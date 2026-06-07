from __future__ import annotations

from .llm import LLMClient
from .world import Post


def transcript(feed: list[Post]) -> str:
    """Render the feed as a readable, round-delimited transcript."""
    lines: list[str] = []
    current = 0
    for p in feed:
        if p.round != current:
            current = p.round
            lines.append(f"\n— Round {current} —")
        if p.kind == "inject":
            lines.append(f"📰 {p.text}")
        else:
            lines.append(f"{p.author}: {p.text}")
    return "\n".join(lines).strip()


def generate_report(client: LLMClient, seed: str, question: str, feed: list[Post]) -> str:
    return client.report(seed=seed, question=question, transcript=transcript(feed))
