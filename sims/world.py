from __future__ import annotations

import random
from dataclasses import dataclass, field
from typing import Callable, Optional

from .agents import Agent
from .llm import LLMClient


@dataclass
class Post:
    round: int
    author: str
    text: str
    kind: str = "agent"  # "agent" | "inject"


@dataclass
class World:
    """A shared feed of posts that agents read and write to."""

    seed: str
    agents: list[Agent]
    feed: list[Post] = field(default_factory=list)
    feed_window: int = 8  # how many recent posts an agent sees each turn

    def recent_text(self) -> str:
        window = self.feed[-self.feed_window:]
        return "\n".join(f"{p.author}: {p.text}" for p in window)


def run_simulation(
    client: LLMClient,
    world: World,
    rounds: int,
    injections: Optional[dict] = None,   # {round_number: breaking-news text}
    on_post: Optional[Callable[[Post], None]] = None,
    rng: Optional[random.Random] = None,
) -> list[Post]:
    """Run `rounds` rounds. Each round: optionally inject an event, then every agent
    posts once (in randomized order) reacting to the recent feed and their own history.

    `injections` is the "God's-eye view" lever from MiroFish — drop a new variable into
    the world mid-run and watch the agents respond to it.
    """
    injections = injections or {}
    rng = rng or random.Random()

    for r in range(1, rounds + 1):
        if r in injections:
            post = Post(r, "EVENT", injections[r], kind="inject")
            world.feed.append(post)
            if on_post:
                on_post(post)

        order = list(world.agents)
        rng.shuffle(order)
        for agent in order:
            text = client.react(
                name=agent.name,
                persona=agent.persona,
                seed=world.seed,
                recent=world.recent_text(),
                own_recent=agent.recent_memory(),
                round_no=r,
            )
            post = Post(r, agent.name, text)
            world.feed.append(post)
            agent.remember(text)
            if on_post:
                on_post(post)

    return world.feed
