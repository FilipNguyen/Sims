# Concept — what we borrowed, what we cut

Sims is a deliberately tiny take on **agent-based social simulation for prediction**,
distilled from [`666ghj/MiroFish`](https://github.com/666ghj/MiroFish) (65k★, AGPL-3.0).
We took the *idea*, not the code — Sims is an independent, MIT-licensed reimplementation.
(A read-only reference clone lives outside this repo at `../MiroFish-reference`.)

## The one idea worth stealing

> Spawn many agents with distinct personalities, drop them into a scenario, let them
> react to each other over time, then read the emergent behavior as a forecast.
> "Rehearse the future in a sandbox."

Everything else MiroFish does is machinery in service of that loop. For a simple version
we keep the loop and throw the machinery away.

## The core loop (what Sims keeps)

```
seed  →  personas  →  simulate K rounds  →  report
```

1. **seed** — a paragraph describing the scenario (a news event, a launch, a policy).
2. **personas** — one LLM call invents N diverse people who'd react to it.
3. **simulate** — for K rounds, every agent reads the recent feed + their own past
   posts and writes one in-character reaction. Optional **injections** drop a new event
   into the world mid-run (MiroFish's "God's-eye view" lever).
4. **report** — one LLM call reads the whole transcript and forecasts the outcome.

## Keep / cut

| MiroFish piece | Why it exists there | Sims |
|---|---|---|
| **OASIS** sim framework (CAMEL-AI) | full social-network dynamics | ~40-line round loop in `world.py` |
| **Zep Cloud** memory graph | long-term per-agent memory | a `list[str]` on each `Agent` |
| **GraphRAG + ontology builder** | structure the seed into a knowledge graph | feed the seed text straight into prompts |
| **Vue + Vite dashboard** | interactive UI | `rich` CLI output (+ optional `--out` markdown) |
| **Docker / IPC / process manager** | run sims as managed subprocesses | one in-process Python program |
| **ReportAgent + toolset** | agentic, multi-tool reporting | one summarizing LLM call (`report.py`) |
| LLM via OpenAI SDK format | model-agnostic | **kept** — same `LLM_*` env vars |

## Architecture

```
sims/
  llm.py      # the only file that talks to a model; offline stub lives here too
  agents.py   # Agent = name + persona + memory
  world.py    # Post, World (shared feed), run_simulation() — the round engine
  report.py   # transcript + final forecast call
  cli.py      # argparse + rich output; `sims run <scenario.json>`
```

Two design choices that buy a lot of simplicity:

- **Offline mode.** No API key ⇒ deterministic stub responses. The whole pipeline runs
  with zero network/installs, which is what makes the demo and the test trivial.
- **The client speaks the app's language** (`personas` / `react` / `report`), so no other
  module ever touches a prompt or a message array.

## Deliberately NOT here (yet)

Knowledge-graph grounding, persistent memory across runs, agent-to-agent direct messaging,
multiple platforms, a web UI. Add them only if a real use case demands it — see the README's
"Where to take it next."

## License note

MiroFish is **AGPL-3.0** (strong copyleft; network use counts as distribution). Copying its
code would force Sims to be AGPL too. Ideas aren't copyrightable — only code is — so the
clean-architecture move and the license-safe move are the same: **reference, don't copy.**
The upstream engine **OASIS** is Apache-2.0 if you ever want a permissive base to build *on*.
