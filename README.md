# Sims
<img width="1115" height="791" alt="image" src="https://github.com/user-attachments/assets/76901876-e079-427f-96f3-d1b27fd7f518" />
<img width="1109" height="793" alt="image" src="https://github.com/user-attachments/assets/66a89449-91dd-4fb7-8a77-82887e8f6a62" />
<img width="1103" height="671" alt="image" src="https://github.com/user-attachments/assets/abc985f3-0889-4d1f-ae03-57c817fda992" />


A tiny **LLM swarm-simulation sandbox**. Seed a scenario, spawn a handful of agents with
personas, let them react to each other over several rounds, then forecast the likely
outcome.

It's a deliberately small take on the multi-agent-prediction idea popularized by
[MiroFish](https://github.com/666ghj/MiroFish) — the one interesting loop, none of the
heavy machinery. See [`docs/CONCEPT.md`](docs/CONCEPT.md) for what was kept vs. cut.

```
seed  →  personas  →  simulate K rounds  →  report
```

## Quickstart

No API key required — it runs offline out of the box with deterministic stub responses:

```bash
python -m sims run examples/always_online.json --offline
```

For a real simulation, point it at any OpenAI-compatible API:

```bash
cp .env.example .env            # then fill in LLM_API_KEY (+ LLM_BASE_URL / LLM_MODEL_NAME)
python -m sims run examples/always_online.json
```

Install the deps (and the `sims` command) with:

```bash
python -m venv .venv && source .venv/bin/activate
pip install -e .
sims run examples/always_online.json --offline
```

## Usage

```bash
sims run [scenario.json] [options]

  --seed TEXT       scenario seed (overrides the file)
  --question TEXT   prediction question (overrides the file)
  --agents N        number of agents        (default 6)
  --rounds N        number of rounds         (default 5)
  --model NAME      LLM model (else $LLM_MODEL_NAME)
  --offline         force deterministic offline mode
  --rng N           fix the random seed for reproducible turn order
  --out DIR         save feed.md + report.md to DIR
```

You can skip the file entirely:

```bash
sims run --seed "City bans cars downtown on weekends." \
         --question "How does sentiment shift over a month?" \
         --agents 8 --rounds 6 --offline
```

## Scenario file

```json
{
  "title": "Always-Online Backlash",
  "seed": "Northwind Games announces its next single-player RPG will require always-online...",
  "question": "How will the community respond, and will Northwind walk it back?",
  "agents": 6,
  "rounds": 5,
  "injections": { "3": "BREAKING: a leaked memo suggests it's really about ad telemetry." }
}
```

`injections` is the **"God's-eye view"** lever: drop a new event into the world at a given
round and watch the agents respond to it.

## Configuration

| Variable | Purpose |
|---|---|
| `LLM_API_KEY` | API key. **Empty ⇒ offline mode.** |
| `LLM_BASE_URL` | OpenAI-compatible endpoint (OpenAI, Qwen/DashScope, vLLM, Ollama, …) |
| `LLM_MODEL_NAME` | model name (default `gpt-4o-mini`) |

## How it works

| File | Job |
|---|---|
| `sims/llm.py` | the only file that talks to a model; offline stub lives here |
| `sims/agents.py` | `Agent` = name + persona + memory of its own posts |
| `sims/world.py` | `World` (shared feed) + `run_simulation()` — the round engine |
| `sims/report.py` | transcript + the final forecast call |
| `sims/cli.py` | argparse + `rich` output |

## Tests

```bash
pip install -e ".[dev]"
pytest
```

The suite runs entirely offline — no key, no network.

## Where to take it next

- Persistent memory across runs (swap the in-memory list for a small store).
- Agent-to-agent replies / threads instead of a flat feed.
- A second platform with different dynamics, run in parallel.
- A lightweight web view over the saved `feed.md` / `report.md`.

## Credit & license

Concept inspired by [MiroFish](https://github.com/666ghj/MiroFish) (AGPL-3.0) and the
[OASIS](https://github.com/camel-ai/oasis) engine (Apache-2.0). **Sims is an independent
implementation — no MiroFish code is used — and is released under the MIT License.**
