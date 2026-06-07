from __future__ import annotations

import argparse
import json
import random
from pathlib import Path

from .agents import Agent
from .llm import LLMClient
from .report import generate_report, transcript
from .world import World, run_simulation


def _load_dotenv() -> None:
    try:
        from dotenv import load_dotenv

        load_dotenv()
    except ImportError:
        pass  # dotenv is optional; real env vars still work


def load_scenario(path: str, args) -> dict:
    data: dict = {}
    if path:
        data = json.loads(Path(path).read_text())

    # CLI flags override the file
    if args.seed is not None:
        data["seed"] = args.seed
    if args.question is not None:
        data["question"] = args.question
    if args.agents is not None:
        data["agents"] = args.agents
    if args.rounds is not None:
        data["rounds"] = args.rounds

    data.setdefault("agents", 6)
    data.setdefault("rounds", 5)
    if not data.get("seed") or not data.get("question"):
        raise SystemExit(
            "Need a 'seed' and a 'question' — provide a scenario file or use --seed/--question."
        )
    # JSON object keys are strings; the simulator keys injections by int round number.
    data["injections"] = {int(k): v for k, v in (data.get("injections") or {}).items()}
    return data


def main(argv=None) -> None:
    _load_dotenv()

    parser = argparse.ArgumentParser(prog="sims", description="A tiny LLM swarm-simulation sandbox.")
    sub = parser.add_subparsers(dest="cmd")

    run = sub.add_parser("run", help="Run a simulation")
    run.add_argument("scenario", nargs="?", help="Path to a scenario JSON file")
    run.add_argument("--seed", help="Scenario seed text (overrides the file)")
    run.add_argument("--question", help="Prediction question (overrides the file)")
    run.add_argument("--agents", type=int, help="Number of agents")
    run.add_argument("--rounds", type=int, help="Number of rounds")
    run.add_argument("--model", help="LLM model name (else $LLM_MODEL_NAME)")
    run.add_argument("--offline", action="store_true", help="Force deterministic offline mode")
    run.add_argument("--rng", type=int, help="Random seed for reproducible turn order")
    run.add_argument("--out", help="Directory to save feed.md + report.md")

    args = parser.parse_args(argv)
    if args.cmd != "run":
        parser.print_help()
        return

    from rich.console import Console
    from rich.markdown import Markdown
    from rich.panel import Panel

    console = Console()
    sc = load_scenario(args.scenario, args)
    client = LLMClient(model=args.model, offline=args.offline)

    if client.offline:
        console.print(
            "[yellow]● offline mode[/] — no LLM_API_KEY (or --offline). Using the deterministic stub.\n"
        )

    console.rule(f"[bold]{sc.get('title', 'Simulation')}")
    console.print(
        f"[dim]Seed:[/] {sc['seed']}\n"
        f"[dim]Question:[/] {sc['question']}\n"
        f"[dim]{sc['agents']} agents × {sc['rounds']} rounds[/]\n"
    )

    personas = client.personas(sc["seed"], sc["agents"])
    if not personas:
        raise SystemExit("Persona generation returned nothing — try again or check the model.")
    agents = [Agent(name=p["name"], persona=p["persona"]) for p in personas]
    for a in agents:
        console.print(f"  [bold cyan]{a.name}[/] — [dim]{a.persona}[/]")
    console.print()

    world = World(seed=sc["seed"], agents=agents)
    seen_round = {"r": 0}

    def on_post(p):
        if p.round != seen_round["r"]:
            seen_round["r"] = p.round
            console.rule(f"Round {p.round}", style="dim")
        if p.kind == "inject":
            console.print(f"  [bold red]📰 {p.text}[/]")
        else:
            console.print(f"  [bold]{p.author}[/]: {p.text}")

    rng = random.Random(args.rng) if args.rng is not None else random.Random()
    feed = run_simulation(
        client, world, sc["rounds"], injections=sc["injections"], on_post=on_post, rng=rng
    )

    console.print()
    console.rule("[bold green]Prediction Report")
    report_md = generate_report(client, sc["seed"], sc["question"], feed)
    console.print(Panel(Markdown(report_md), border_style="green"))

    if args.out:
        outdir = Path(args.out)
        outdir.mkdir(parents=True, exist_ok=True)
        (outdir / "feed.md").write_text(transcript(feed) + "\n")
        (outdir / "report.md").write_text(report_md + "\n")
        console.print(f"\n[dim]Saved feed.md and report.md → {outdir}/[/]")
