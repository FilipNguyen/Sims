from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class Agent:
    """One simulated person: a name, a one-line persona, and a memory of their own posts."""

    name: str
    persona: str
    memory: list[str] = field(default_factory=list)  # this agent's own past posts, oldest first

    def remember(self, post: str) -> None:
        self.memory.append(post)

    def recent_memory(self, k: int = 3) -> str:
        return "\n".join(f"- {m}" for m in self.memory[-k:])
