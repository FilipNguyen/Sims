"""The only place that talks to a model.

One thin wrapper over the OpenAI SDK format (so it works with OpenAI, Qwen/DashScope,
vLLM, Ollama, ... via LLM_BASE_URL), plus a deterministic OFFLINE mode used whenever
there's no API key. Offline mode lets the whole simulation — personas, reactions,
report — run with no network and no installs, which is what powers the demo and tests.

The client speaks the app's language (personas / react / report) so the rest of the
code never has to think about prompts or message formats.
"""

from __future__ import annotations

import hashlib
import json
import os
import re

# --------------------------------------------------------------------------- #
# Offline stub data — deterministic, so demos and tests are reproducible.
# --------------------------------------------------------------------------- #

_PERSONA_POOL = [
    ("Maya Chen", "a pragmatic software engineer who distrusts hype and asks for evidence"),
    ("Deborah Hale", "a longtime community organizer who frames everything around fairness"),
    ("Theo Park", "an excitable early-adopter who loves anything new and shiny"),
    ("Frank Russo", "a blue-collar skeptic who assumes someone is being ripped off"),
    ("Priya Nair", "a data journalist who wants numbers before forming an opinion"),
    ("Sam Whitlock", "a small-business owner worried about costs and disruption"),
    ("Lena Ortiz", "an idealistic student who sees every change as a chance for progress"),
    ("Gordon Vale", "a nostalgic retiree who is instinctively resistant to change"),
    ("Aisha Bello", "a marketing strategist who thinks first about optics and narrative"),
    ("Niko Adler", "a contrarian who enjoys arguing the unpopular side"),
]

_REACT_TEMPLATES = [
    "Honestly? Not surprised by this. We've seen where it leads.",
    "Wait — is this actually confirmed, or are we all reacting to a headline?",
    "This could genuinely change things if they follow through. Cautiously optimistic.",
    "Hard pass. Someone always pays for these 'improvements', and it's us.",
    "Show me the numbers. Until then this is just vibes.",
    "People are overreacting. Give it a week and nobody will care.",
    "Finally. This is the push we needed, even if it's messy at first.",
    "I don't trust the timing of this announcement at all.",
]


def _pick(options: list, *keys) -> str:
    """Deterministically choose an option from a hash of the keys."""
    digest = hashlib.md5("|".join(str(k) for k in keys).encode()).hexdigest()
    return options[int(digest, 16) % len(options)]


def _stub_personas(seed: str, n: int) -> list:
    out = []
    for i in range(n):
        name, persona = _PERSONA_POOL[i % len(_PERSONA_POOL)]
        if i >= len(_PERSONA_POOL):
            name = f"{name} #{i // len(_PERSONA_POOL) + 1}"
        out.append({"name": name, "persona": persona})
    return out


def _stub_react(name: str, round_no: int) -> str:
    return _pick(_REACT_TEMPLATES, name, round_no)


def _stub_report(seed: str, question: str, transcript: str) -> str:
    posts = len([ln for ln in transcript.splitlines() if ":" in ln])
    return (
        "# Prediction Report  _(offline stub)_\n\n"
        f"**Question:** {question}\n\n"
        "## Likely Outcome\n"
        "Initial outrage from a vocal minority, a partial walk-back, then grudging "
        "acceptance by most. \n\n"
        "## Key Dynamics\n"
        f"- {posts} posts exchanged across the simulation.\n"
        "- Skeptics and evidence-seekers set the tone; early-adopters lose ground over time.\n"
        "- Any mid-run 'breaking' event sharply re-polarizes the discussion.\n\n"
        "## Dissenting Voices\n"
        "A persistent contrarian bloc keeps the debate alive past the first news cycle.\n\n"
        "## Confidence\n"
        "Low — this is the deterministic offline stub. Set `LLM_API_KEY` for a real forecast.\n"
    )


def _extract_json(text: str):
    """Pull the first JSON object out of a model response (tolerates ``` fences/prose)."""
    if not text:
        return None
    match = re.search(r"\{.*\}", text, re.DOTALL)
    if not match:
        return None
    try:
        return json.loads(match.group(0))
    except json.JSONDecodeError:
        return None


# --------------------------------------------------------------------------- #
# The client
# --------------------------------------------------------------------------- #

class LLMClient:
    def __init__(self, model: str = None, temperature: float = 0.9, offline: bool = False):
        self.temperature = temperature
        self.model = model or os.getenv("LLM_MODEL_NAME", "gpt-4o-mini")
        # No key => offline, automatically. Keeps `sims run` working out of the box.
        self.offline = offline or not os.getenv("LLM_API_KEY")
        self._client = None
        if not self.offline:
            from openai import OpenAI  # lazy: offline mode needs nothing installed

            self._client = OpenAI(
                api_key=os.getenv("LLM_API_KEY"),
                base_url=os.getenv("LLM_BASE_URL") or None,
            )

    # -- intent-named methods the app calls ---------------------------------- #

    def personas(self, seed: str, n: int) -> list:
        if self.offline:
            return _stub_personas(seed, n)

        system = (
            "You design diverse, believable personas for a social simulation. "
            "Return STRICT JSON only, no prose."
        )
        user = (
            f"Scenario:\n{seed}\n\n"
            f"Invent {n} distinct people who would plausibly react to this online. "
            "Vary age, profession, temperament, and starting stance "
            "(supportive / hostile / skeptical / indifferent). Return JSON shaped as: "
            '{"agents": [{"name": "First Last", "persona": "one vivid sentence"}]}'
        )
        data = self._complete_json(
            [{"role": "system", "content": system}, {"role": "user", "content": user}]
        )
        agents = (data.get("agents") or [])[:n]
        return [
            {"name": a["name"], "persona": a["persona"]}
            for a in agents
            if a.get("name") and a.get("persona")
        ]

    def react(self, name: str, persona: str, seed: str, recent: str, own_recent: str, round_no: int) -> str:
        if self.offline:
            return _stub_react(name, round_no)

        system = (
            f"You are {name}. {persona} "
            "You are posting on a public social feed as events unfold. Stay fully in "
            "character. Write ONE short post (1-3 sentences). Be specific and human. "
            "No hashtags unless they feel natural."
        )
        user = (
            f"SITUATION:\n{seed}\n\n"
            f"RECENT FEED:\n{recent or '(nothing yet — you are early)'}\n\n"
            f"YOUR EARLIER POSTS:\n{own_recent or '(none)'}\n\n"
            "Write your next post:"
        )
        return self._complete(
            [{"role": "system", "content": system}, {"role": "user", "content": user}]
        )

    def report(self, seed: str, question: str, transcript: str) -> str:
        if self.offline:
            return _stub_report(seed, question, transcript)

        system = (
            "You are a prediction analyst. You read a simulated public discussion and "
            "forecast the likely real-world trajectory. Be concrete, name the key "
            "dynamics, acknowledge dissent, and give a calibrated confidence level."
        )
        user = (
            f"SCENARIO:\n{seed}\n\n"
            f"PREDICTION QUESTION:\n{question}\n\n"
            f"SIMULATED DISCUSSION (chronological):\n{transcript}\n\n"
            "Write a concise markdown report with sections: "
            "Likely Outcome, Key Dynamics, Dissenting Voices, Confidence."
        )
        return self._complete(
            [{"role": "system", "content": system}, {"role": "user", "content": user}]
        )

    # -- low-level calls ----------------------------------------------------- #

    def _complete(self, messages, temperature: float = None) -> str:
        resp = self._client.chat.completions.create(
            model=self.model,
            messages=messages,
            temperature=self.temperature if temperature is None else temperature,
        )
        return (resp.choices[0].message.content or "").strip()

    def _complete_json(self, messages) -> dict:
        # Ask for JSON in the prompt and parse, with one corrective retry. We avoid
        # response_format={"type":"json_object"} because some OpenAI-compatible
        # endpoints reject it.
        for _ in range(2):
            raw = self._complete(messages, temperature=0.7)
            parsed = _extract_json(raw)
            if parsed is not None:
                return parsed
            messages = messages + [
                {"role": "assistant", "content": raw},
                {"role": "user", "content": "That was not valid JSON. Reply with ONLY the JSON object."},
            ]
        return {"agents": []}
