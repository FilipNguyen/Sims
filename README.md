# Retention Lab

**Simulate your users as AI agents and A/B-test your notifications for retention — before you ship to a single real person.**

Retention Lab spawns your user base as agents with real identities and 48-hour daily routines, fires two notification strategies at them, and shows which one actually pulls people back — with realistic, believable metrics. A **Claude** agent writes the contextual notifications live, and a **[Mubit](https://mubit.ai)** operational-memory layer lets that agent *learn what works and carry it forward across every run.*

> The app lives in [`twin-lab/`](twin-lab/) — Next.js + Anthropic Claude + Mubit.

<img width="1115" height="791" alt="Retention Lab — build users & design the notification" src="https://github.com/user-attachments/assets/76901876-e079-427f-96f3-d1b27fd7f518" />
<img width="1109" height="793" alt="Retention Lab — life-windows simulation" src="https://github.com/user-attachments/assets/66a89449-91dd-4fb7-8a77-82887e8f6a62" />
<img width="1103" height="671" alt="Retention Lab — retention metrics" src="https://github.com/user-attachments/assets/abc985f3-0889-4d1f-ae03-57c817fda992" />

---

## The problem

For a B2C app — here, a wellness / mental-health / astrology companion — **retention is the game, and notifications are the main lever to win people back.** But you can't tell whether a notification strategy will actually re-engage users until you ship it to real people. By then the damage is done:

- Generic blasts (*"Don't break your streak!"*, *"We miss you 👋"*) fired at a fixed 9am hit people mid-commute, get ignored, and **train users to swipe your notifications away.**
- A/B testing on real users takes weeks, experiments on actual humans, and you only learn *after* you've already churned them.

## The solution

Run the experiment on simulated users in seconds instead of on real users over weeks:

```
Build your users  →  Design the notification  →  Run the A/B  →  Realistic retention metrics
```

1. **Build your user base.** Describe who uses your app. Each becomes an agent with a full identity — age, city, occupation, relationship, the specific thing they shared (a breakup, grief, a big interview), saved facts, a chat history — and a realistic 48-hour daily routine (sleep, commute, work, meals, leisure).
2. **Design the notification.** Two arms, A/B'd:
   - **Control** — the generic 9am blast most apps send.
   - **Variant** — a **contextual, well-timed** message written **live by Claude** from that person's identity, delivered around *their* active hour, plus an intelligent follow-up that checks back later.
3. **Run the A/B.** Every agent lives out 48 hours. Notifications fire; the agents react like humans — you watch it play out in a Sims-style grid of "life windows."
4. **Read the metrics.** Re-engagement, right-time delivery, conversations/user, sessions/user — with a two-proportion z-test for significance.

### Why the metrics are believable

The behavioral model is **stochastic and emergent**, not scripted to make the variant win. It models real human response:

- **Low push open-rates** — contextual + well-timed does best, generic does poorly — scaled by each agent's engagement and openness.
- **Probabilistic delivery timing** — even smart targeting is good-but-imperfect (~75%); a blanket 9am only lands for whoever happens to be free (~28%).
- **Notification fatigue** — over-pinging and mistiming build annoyance until people tune out.
- **Churn drift** — some users leave no matter what you send.
- **An organic-usage floor** — people open the app on their own, so notifications *add incrementally* (session lift is honestly modest, not 5×).

Result: numbers that land in real ranges (re-engagement ~35–48% vs ~10–16%, right-time ~75% vs ~28%, *p* small-but-real) and **vary by cohort**, because each agent's traits drive its own behavior.

---

## Mubit — operational memory (the learning core)

A one-shot simulator forgets everything between runs. Retention Lab doesn't — the notification agent has **operational memory powered by [Mubit](https://mubit.ai)**, and that learning loop is what makes the agents *improve* instead of just react:

```
   run an A/B  ──▶  remember what worked  (global "lessons")  ─┐
                                                               │  compounds across
   write the next notification  ◀──  recall relevant lessons  ─┘  runs & sessions
```

- **Remember** — after every A/B run, the agent stores what it learned as global lessons: the re-engagement deltas, and the specific contextual notifications that landed *and got a reply*, tagged by situation and topic. → `rememberLessons()`
- **Recall** — before writing a notification for a new person, the agent queries its memory for what's re-engaged *similar* people in past simulations and folds those lessons directly into Claude's prompt. → `recallLessons()`

So **the more you simulate, the smarter the copy gets** — retention know-how accumulates instead of evaporating. The UI surfaces this with a `🧠 N past lessons applied` badge whenever recalled memory shapes the generated notification.

Implementation: [`twin-lab/src/lib/memory.ts`](twin-lab/src/lib/memory.ts) (recall/remember) wired into the `/api/preview` and `/api/run` routes and the `writeNotification()` prompt. Without a `MUBIT_API_KEY`, every memory call is a graceful no-op — the app still runs, the agents just don't carry lessons forward.

---

## Stack

- **Next.js 14** (App Router) · React · TypeScript · Tailwind
- **Anthropic Claude** (Haiku) — live, profile-aware notification copy
- **Mubit** — cross-run operational memory for the notification agent
- Deterministic, seeded simulation engine — the A/B itself needs no external calls
- Code-defined pixel-art "life windows" (no binary assets)

## Run it locally

```bash
cd twin-lab
npm install
# create twin-lab/.env.local with your keys (see below), then:
npm run dev          # → http://localhost:3000  (or: PORT=3100 npm run dev)
```

### Environment variables

| Variable | Needed for | What it does |
|---|---|---|
| `LLM_API_KEY` | live Claude copy | Anthropic API key. Without it, notifications fall back to deterministic templates and the demo still runs. |
| `LLM_MODEL_NAME` | optional | Model id, defaults to `claude-haiku-4-5`. |
| `MUBIT_API_KEY` | the memory loop | Mubit key — enables recall/remember. Without it, memory is a no-op. |
| `MUBIT_ENDPOINT` | optional | Defaults to `https://api.mubit.ai`. |

> Use `LLM_API_KEY`, **not** `ANTHROPIC_API_KEY` — some shells pre-set an empty `ANTHROPIC_API_KEY` that Next.js won't override, so your key would be silently ignored.

## Deploy (Vercel)

`next build` is clean. Push to `main`, import the repo on Vercel, and set the env vars above in **Project → Settings → Environment Variables** — your `.env.local` is gitignored and does **not** deploy. The run-store writes to `/tmp` on Vercel automatically.

---

<sub>This grew out of an earlier Python LLM-swarm prototype (still under [`sims/`](sims/) and [`docs/`](docs/)), itself inspired by [MiroFish](https://github.com/666ghj/MiroFish) (AGPL-3.0) and [OASIS](https://github.com/camel-ai/oasis) (Apache-2.0). Retention Lab is an independent implementation — no MiroFish code is used — released under the MIT License.</sub>
