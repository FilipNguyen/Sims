"""Smoke test for the simulation loop, using offline mode (no API key, no network).

Catches the regression class that matters most for a sim engine: wrong number of
turns, dropped injections, or an empty report.
"""

import random

from sims.agents import Agent
from sims.llm import LLMClient
from sims.report import generate_report, transcript
from sims.world import World, run_simulation


def test_offline_run_has_expected_shape():
    client = LLMClient(offline=True)
    seed = "A game studio adds an always-online requirement to its single-player game."

    personas = client.personas(seed, 4)
    assert len(personas) == 4
    assert all(p["name"] and p["persona"] for p in personas)

    agents = [Agent(name=p["name"], persona=p["persona"]) for p in personas]
    world = World(seed=seed, agents=agents)
    feed = run_simulation(
        client,
        world,
        rounds=3,
        injections={2: "BREAKING: launch-day servers crash."},
        rng=random.Random(0),
    )

    agent_posts = [p for p in feed if p.kind == "agent"]
    injects = [p for p in feed if p.kind == "inject"]
    assert len(agent_posts) == 4 * 3      # every agent posts once per round
    assert len(injects) == 1              # the injection landed
    assert all(a.memory for a in agents)  # agents accumulated their own history

    report = generate_report(client, seed, "What happens to the studio's reputation?", feed)
    assert report.strip()
    assert "Round 2" in transcript(feed)


def test_personas_scale_past_the_pool():
    client = LLMClient(offline=True)
    personas = client.personas("anything", 13)
    assert len(personas) == 13
    assert len({p["name"] for p in personas}) == 13  # names stay unique past the stub pool
