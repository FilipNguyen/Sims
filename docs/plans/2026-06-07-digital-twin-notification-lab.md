# Digital Twin Notification Lab — Implementation Plan

> **For agentic workers:** Follow this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A locally-hostable web app that turns granular (synthetic) user data into thousands of LLM-infused "digital twins," generates personalized wellness-app notifications, and A/B-tests notification strategies against the twins in accelerated time — with a self-improving optimizer loop and a sim-vs-real calibration gap — so decisions that normally need days of live testing resolve in seconds.

**Architecture:** One Next.js full-stack app. A deterministic, **offline-first simulation core** (pure TypeScript, no API key required) models each twin's reaction to a notification from its behavioral traits; an optional LLM layer (OpenAI-compatible) writes notification copy and qualitative analysis. Experiments, an evolutionary optimizer, and a calibration loop run server-side and persist to SQLite; a shadcn/ui dashboard visualizes the cohort, live A/B time series, the multi-generation improvement curve, and the shrinking sim-to-real gap.

**Tech Stack:** Next.js 15 (App Router) · TypeScript · Tailwind CSS + shadcn/ui · Recharts · better-sqlite3 · OpenAI SDK (with deterministic offline mock fallback) · Vitest + Testing Library · tsx (scripts).

---

## 1. Why this exists (context for the engineer)

The origin: a real B2C wellness app has a chatbot. Instead of cron/scheduled/"you've been inactive" notifications, an LLM reads each user's **conversation + profile** and writes a **personalized notification** plus the **best time** to send it. We want to A/B-test that engine (copy, tone, timing, system prompt) — but live tests take 1–2 days per signal.

The idea (this project): because the chatbot yields **granular** per-user data — not just age/nationality, but motivations, emotions, problems, behavior — we can build a **digital twin** of each user, spin up thousands of them, and run the A/B test **against the twins in simulated time**. Grounded in real granular humans, the simulated result closely tracks reality. Then a **feedback loop** turns each result into the next experiment, running continuously ("overnight"), while occasional real-user tests **calibrate** the simulator so its predictions compound toward reality.

We **cannot use real user data** (privacy + a proprietary API), so this project generates **synthetic** twins with the same shape of granular data and demonstrates the entire pipeline end-to-end. It is a throwaway demo whose job is to make judges *understand and believe* the loop.

## 2. How this uses MiroFish's principles

[MiroFish](https://github.com/666ghj/MiroFish) is a multi-agent "swarm intelligence" engine: extract a seed from the real world, build a high-fidelity parallel world of agents with personalities + memory, inject variables from a "God's-eye view," simulate, and have a report agent forecast outcomes. We borrow the principles, not the code (it is AGPL — see §9).

| MiroFish principle | MiroFish module (reference clone `../MiroFish-reference`) | Our adaptation |
|---|---|---|
| Seed from real signal → high-fidelity personas | `services/oasis_profile_generator.py`, `ontology_generator.py` | `lib/sim/generator.ts` builds twins from granular trait distributions (stand-in for chatbot-derived profiles) |
| Population-scale agents with personality + memory | `services/simulation_runner.py`, `zep_*` memory | `Twin` carries traits + a synthetic `conversation`; thousands simulated per experiment |
| God's-eye variable injection | the "inject variables to deduce trajectories" UX | an **A/B variant = the injected variable**; we observe divergence in engagement |
| Simulate-then-decide ("rehearse the future") | `services/simulation_manager.py` | `runExperiment()` resolves a strategy decision before any real rollout |
| Report/analysis agent | `services/report_agent.py` | `analyzeExperiment()` (LLM, optional) narrates the winner + why |
| **Beyond MiroFish:** closed optimization loop + real calibration | — (MiroFish stops at one forecast) | `lib/optimizer.ts` evolves variants across generations; `lib/sim/calibration.ts` shrinks the sim↔real gap so accuracy **compounds** |

The novel contribution to highlight for judges: MiroFish forecasts *once*; we close the loop — **simulate → optimize → re-simulate**, continuously, and **calibrate against reality** so the lab gets more trustworthy over time.

## 3. Key design decisions (flag if you disagree)

1. **Stack = Next.js full-stack (TypeScript), not Python.** One process, one deploy, best-in-class polished UI (shadcn/ui), trivial to run in front of judges. The simulation is LLM-/IO-bound, not CPU-bound, so TS is fine. (The earlier Python `sims/` CLI in this repo was the concept prototype; this is the product. They can coexist — this app does not import it.)
2. **Offline-first, deterministic simulation core.** The behavioral reaction model is pure math seeded by `(twinId, strategyId, salt)` — **no API key needed**, instant, reproducible. This is what makes a 1000-twin overnight run feasible *and* makes a live demo b/ TDD reliable. The LLM is used only for (a) notification **copy**, (b) qualitative **analysis**, and (c) optional **free-text reactions on a small sample** for color — never 1000× per round.
3. **Hybrid simulator.** Fast quantitative model for scale + LLM for depth. This is also how you'd build it for real (cost). Judges see both: numbers that move *and* believable human copy/reactions.
4. **SQLite via better-sqlite3** (synchronous, file-based, zero-config) for durable state — the "compounding over time" story needs persistence across restarts.
5. **Accelerated virtual time.** A "round/generation" compresses a day of sends; "overnight" = many generations run quickly. A `scripts/run-campaign.ts` can genuinely run for hours headless if desired.

## 4. Demo narrative (the story judges should leave with)

1. **"Here are 1,000 users we can't see."** Generate a synthetic cohort; show distributions of age, nationality, motivation, emotion (Cohort page). *These stand in for real chatbot-profiled users.*
2. **"This is the product."** Pick one twin, read its (synthetic) chat, click **Generate notification** → personalized copy + a send time, with the LLM's rationale (Notifications page).
3. **"Normally we'd wait two days. Watch this."** Define Variant A vs B (tone/timing/prompt), **Run** → live time-series of opens by hour, per-variant open/reply/engagement, **winner + lift % + p-value** in seconds (Experiments page).
4. **"Now it improves itself."** Hit **Run campaign** → the optimizer mutates the winner into a new generation, re-simulates, and the **improvement curve** climbs across generations; a leaderboard of strategies emerges (Campaign page). Toggle **overnight** to let it run.
5. **"But is the sim *right*?"** The Calibration page shows sim predictions vs (synthetic) "real" outcomes and the **gap shrinking** as real samples accumulate — the lab earns trust and compounds (Calibration page).
6. Close on the loop diagram: *real signal → twins → simulate → optimize → (calibrate ↔ real) → better decisions, faster.*

## 5. Scope check

This spec spans several subsystems (synthetic data, notification engine, reaction simulator, A/B + stats, optimizer/campaign, calibration, UI). Per our planning rules these *could* be separate plans. I kept them in **one plan** because (a) it is a single demo telling one continuous story, (b) every subsystem shares one data model and one UI shell, and (c) splitting would fragment the narrative. Mitigation: the plan is **phased**, and **each phase ends with working, demoable, tested software** — you can stop after any phase and have something real. If you want to parallelize, Phases 1–2 (foundations + cohort) unblock everything; Phases 3–5 (notification, model, experiment) are the critical path; Phases 6–7 (campaign, calibration) and the polish in Phase 8 are independent add-ons.

## 6. File structure (decomposition — read before starting tasks)

Each file has one responsibility. Logic lives in `src/lib` (pure, unit-tested); `src/app/api` are thin HTTP handlers; `src/app/*` are pages; `src/components` are presentational.

```
wellness-twin-lab/
├── package.json                      # scripts: dev/build/test/seed/campaign
├── vitest.config.ts                  # vitest + tsconfig path alias
├── vitest.setup.ts                   # jest-dom matchers
├── .env.example                      # LLM_API_KEY / LLM_BASE_URL / LLM_MODEL_NAME (all optional)
├── components.json                   # shadcn/ui config (generated)
├── data/                             # sqlite file lives here (gitignored)
│
├── scripts/
│   ├── seed.ts                       # generate + persist a default cohort
│   └── run-campaign.ts               # headless "overnight" optimizer loop
│
└── src/
    ├── lib/
    │   ├── types.ts                  # ALL shared domain types (single source of truth)
    │   ├── rng.ts                    # mulberry32 + hashSeed (deterministic randomness)
    │   ├── stats.ts                  # normalCdf, twoProportionZTest (significance)
    │   ├── db.ts                     # better-sqlite3 connection + schema + typed repo fns
    │   ├── llm.ts                    # LlmProvider iface; MockProvider + OpenAiProvider; getProvider()
    │   ├── notification.ts           # buildSendHour() + generateNotification()
    │   └── sim/
    │       ├── generator.ts          # generateCohort(): synthetic twins
    │       ├── model.ts              # simulateReaction(): the behavioral heart
    │       ├── experiment.ts         # runExperiment(): assign→generate→react→aggregate→stats→series
    │       ├── optimizer.ts          # proposeNextGeneration(): evolve strategies
    │       ├── campaign.ts           # runGeneration(): one feedback-loop step + leaderboard
    │       └── calibration.ts        # sampleRealOutcomes() + fitCalibration(): sim↔real gap
    │
    ├── app/
    │   ├── layout.tsx                # shell: nav, fonts, theme
    │   ├── globals.css               # tailwind + design tokens
    │   ├── page.tsx                  # landing + loop diagram + "Generate cohort" CTA
    │   ├── cohort/page.tsx           # cohort dashboard (distributions)
    │   ├── notifications/page.tsx    # notification playground
    │   ├── experiments/page.tsx      # A/B setup + run + results
    │   ├── campaign/page.tsx         # feedback loop + improvement curve + leaderboard
    │   ├── calibration/page.tsx      # sim-vs-real gap
    │   └── api/
    │       ├── cohort/route.ts            # GET cohort, POST generate
    │       ├── notifications/route.ts     # POST generate-for-twin
    │       ├── experiments/route.ts       # POST run
    │       ├── campaign/route.ts          # GET state, POST start, POST tick
    │       └── calibration/route.ts       # GET state, POST sample
    │
    └── components/
        ├── nav.tsx                   # top nav across pages
        ├── stat-card.tsx             # labelled metric tile
        ├── twin-card.tsx             # one twin's profile + chat
        ├── distribution-chart.tsx    # reusable bar/hist (Recharts)
        ├── variant-table.tsx         # per-variant metrics + winner highlight
        ├── timeseries-chart.tsx      # opens-by-hour, per variant (Recharts)
        ├── improvement-chart.tsx     # best score by generation (Recharts)
        └── loop-diagram.tsx          # the narrative diagram on the landing page
```

**Naming contract (used consistently across all tasks):**
Types — `Twin`, `Trait`, `Strategy`, `Notification`, `Reaction`, `VariantResult`, `ExperimentResult`, `TimeSeriesPoint`, `CampaignState`, `CalibrationState`.
Core fns — `mulberry32`, `hashSeed`, `normalCdf`, `twoProportionZTest`, `generateCohort`, `buildSendHour`, `generateNotification`, `simulateReaction`, `computeTimingFit`, `compositeScore`, `runExperiment`, `proposeNextGeneration`, `runGeneration`, `sampleRealOutcomes`, `fitCalibration`.
Provider — `LlmProvider`, `MockProvider`, `OpenAiProvider`, `getProvider`.

---

## Phase 0 — Project setup

**Outcome:** a Next.js app with Tailwind, shadcn/ui, Vitest, SQLite deps, and a passing smoke test.

### Task 0.1: Scaffold the app and install dependencies

**Files:**
- Create: the whole `wellness-twin-lab/` Next.js project

- [ ] **Step 1: Create the Next.js app**

Run (from the directory where you want the project; e.g. `~/Desktop`):

```bash
npx create-next-app@latest wellness-twin-lab \
  --typescript --tailwind --eslint --app --src-dir \
  --import-alias "@/*" --use-npm --no-turbopack
cd wellness-twin-lab
```

Expected: a new `wellness-twin-lab/` with `src/app/page.tsx` and Tailwind configured.

- [ ] **Step 2: Install runtime + dev dependencies**

```bash
npm install better-sqlite3 openai recharts zod clsx tailwind-merge class-variance-authority lucide-react
npm install -D @types/better-sqlite3 vitest @vitejs/plugin-react vite-tsconfig-paths jsdom @testing-library/react @testing-library/jest-dom @testing-library/user-event tsx
```

Expected: installs succeed (better-sqlite3 builds a native binary — on macOS with Xcode CLT this is automatic).

- [ ] **Step 3: Commit**

```bash
git init && git add -A && git commit -m "chore: scaffold Next.js app with deps"
```

### Task 0.2: Configure Vitest

**Files:**
- Create: `vitest.config.ts`
- Create: `vitest.setup.ts`
- Modify: `package.json` (scripts)
- Test: `src/lib/smoke.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/smoke.test.ts`:

```ts
import { describe, it, expect } from "vitest";

describe("vitest wiring", () => {
  it("runs and does math", () => {
    expect(2 + 2).toBe(4);
  });
});
```

- [ ] **Step 2: Add Vitest config**

Create `vitest.config.ts`:

```ts
import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import tsconfigPaths from "vite-tsconfig-paths";

export default defineConfig({
  plugins: [react(), tsconfigPaths()],
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./vitest.setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
```

Create `vitest.setup.ts`:

```ts
import "@testing-library/jest-dom";
```

- [ ] **Step 3: Add test scripts to `package.json`**

In the `"scripts"` block add:

```json
"test": "vitest",
"test:run": "vitest run",
"seed": "tsx scripts/seed.ts",
"campaign": "tsx scripts/run-campaign.ts"
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test:run`
Expected: `1 passed` (the smoke test).

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "chore: configure vitest"
```

### Task 0.3: Initialize shadcn/ui and base components

**Files:**
- Create: `components.json`, `src/components/ui/*` (generated), `src/lib/utils.ts` (generated)

> Implementation tip: invoke the **shadcn/ui skill** and the **frontend-design skill** here so generated components follow a real design system, not the generic AI look.

- [ ] **Step 1: Init shadcn/ui**

```bash
npx shadcn@latest init -d
```

Expected: creates `components.json`, `src/lib/utils.ts` (with `cn()`), and wires Tailwind tokens.

- [ ] **Step 2: Add the component primitives we will use**

```bash
npx shadcn@latest add button card tabs table badge select slider input label separator progress sonner skeleton tooltip
```

Expected: files appear under `src/components/ui/`.

- [ ] **Step 3: Verify the app boots**

Run: `npm run dev` then open `http://localhost:3000`.
Expected: default Next page renders with Tailwind styles. Stop the server (Ctrl-C).

- [ ] **Step 4: Add `.env.example` and gitignore the db**

Create `.env.example`:

```bash
# All optional. With no LLM_API_KEY the app runs in deterministic OFFLINE mode.
LLM_API_KEY=
LLM_BASE_URL=
LLM_MODEL_NAME=gpt-4o-mini
```

Append to `.gitignore`:

```
/data/*.db
.env.local
```

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "chore: init shadcn/ui + env scaffolding"
```

---

## Phase 1 — Foundations: types, RNG, statistics

**Outcome:** the shared type vocabulary plus two pure, fully-tested utility modules everything else depends on. These are ideal TDD targets (pure functions, known answers).

### Task 1.1: Define the domain types

**Files:**
- Create: `src/lib/types.ts`

There is no test for type-only declarations; correctness is enforced by the compiler and by every consuming test. This task locks the **naming contract** from §6.

- [ ] **Step 1: Write the types**

Create `src/lib/types.ts`:

```ts
// Single source of truth for the domain. Keep all shared shapes here (DRY).

export type Motivation =
  | "weight_loss" | "stress_relief" | "better_sleep"
  | "fitness" | "mindfulness" | "habit_building";

export type Problem =
  | "low_motivation" | "time_poor" | "anxiety"
  | "insomnia" | "plateau" | "loneliness";

export type EmotionalState =
  | "discouraged" | "hopeful" | "anxious"
  | "motivated" | "neutral" | "frustrated";

export type Gender = "female" | "male" | "nonbinary";

/** Behavioral traits, all normalized 0..1. This is the "granular data" we infuse. */
export interface Trait {
  engagementPropensity: number;    // baseline likelihood to engage at all
  notificationSensitivity: number; // how strongly timing/relevance move them
  churnRisk: number;               // baseline pressure to drop off
  positivityBaseline: number;      // emotional set-point for sentiment
  noveltySeeking: number;          // reward for fresh tone/content
}

export interface ActiveWindow { startHour: number; endHour: number } // local hours, 0..24

export interface ChatTurn { role: "user" | "assistant"; text: string }

export interface Twin {
  id: string;
  // general / demographic (the "easy" data)
  age: number;
  gender: Gender;
  nationality: string;
  locale: string;
  // psychographic (the chatbot-derived data)
  primaryMotivation: Motivation;
  primaryProblem: Problem;
  emotionalState: EmotionalState;
  traits: Trait;
  activeWindow: ActiveWindow;
  conversation: ChatTurn[];
}

export type TimingPolicy =
  | "fixed_morning" | "fixed_evening" | "active_window" | "predicted_peak";

export type Tone = "warm" | "coach" | "clinical" | "playful";

/** A notification strategy — the unit we A/B test and evolve (the "genome"). */
export interface Strategy {
  id: string;
  label: string;
  tone: Tone;
  timingPolicy: TimingPolicy;
  personalizationDepth: 0 | 1 | 2; // 0 generic · 1 profile · 2 profile+conversation
  maxLength: number;               // soft cap on body length (chars)
  systemPrompt: string;            // LLM system prompt (or template key offline)
  generation: number;              // optimizer generation that produced it
  parentId?: string;
}

export interface Notification {
  twinId: string;
  strategyId: string;
  title: string;
  body: string;
  sendHourLocal: number; // 0..24
  rationale: string;
}

export interface Reaction {
  twinId: string;
  strategyId: string;
  opened: boolean;
  engagementSeconds: number;
  replied: boolean;
  sentimentDelta: number; // -1..1
  churnDelta: number;     // -1..1 (negative = retained)
  openHourLocal: number | null; // when opened, for the time series; null if not opened
}

export interface VariantResult {
  strategyId: string;
  label: string;
  n: number;
  openRate: number;
  replyRate: number;
  avgEngagementSeconds: number;
  avgSentimentDelta: number;
  avgChurnDelta: number;
  compositeScore: number; // optimization objective, 0..1-ish
}

export interface TimeSeriesPoint { hour: number; [strategyId: string]: number }

export interface ExperimentResult {
  experimentId: string;
  variants: VariantResult[];
  winner: VariantResult | null;
  controlId: string;
  liftPct: number | null;        // winner vs control composite score
  pValueOpenRate: number | null; // two-proportion z-test, winner vs control opens
  significant: boolean;
  timeSeries: TimeSeriesPoint[];
}

export interface CampaignState {
  id: string;
  generation: number;
  strategies: Strategy[];          // current population
  history: GenerationOutcome[];    // one per generation
  running: boolean;
}

export interface GenerationOutcome {
  generation: number;
  bestStrategyId: string;
  bestLabel: string;
  bestScore: number;
  experiment: ExperimentResult;
}

export interface CalibrationState {
  samples: number;                 // count of "real" samples gathered
  calibrationFactor: number;       // multiplicative correction sim→real
  gapHistory: { samples: number; gap: number }[]; // |sim - real| over time
}
```

- [ ] **Step 2: Verify it compiles**

Run: `npx tsc --noEmit`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: define domain types"
```

### Task 1.2: Deterministic RNG

**Files:**
- Create: `src/lib/rng.ts`
- Test: `src/lib/rng.test.ts`

Why: every "random" choice (trait sampling, reaction noise, assignment) must be **reproducible** so the demo and the tests are stable. We seed a PRNG from string keys.

- [ ] **Step 1: Write the failing test**

Create `src/lib/rng.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { mulberry32, hashSeed } from "./rng";

describe("hashSeed", () => {
  it("is deterministic for the same parts", () => {
    expect(hashSeed("a", 1, "b")).toBe(hashSeed("a", 1, "b"));
  });
  it("differs when parts differ", () => {
    expect(hashSeed("a", 1)).not.toBe(hashSeed("a", 2));
  });
});

describe("mulberry32", () => {
  it("produces values in [0,1)", () => {
    const rng = mulberry32(hashSeed("seed"));
    for (let i = 0; i < 1000; i++) {
      const v = rng();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });
  it("is reproducible for the same seed", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
  it("diverges for different seeds", () => {
    const a = mulberry32(1)();
    const b = mulberry32(2)();
    expect(a).not.toBe(b);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test:run -- src/lib/rng.test.ts`
Expected: FAIL — `Cannot find module './rng'`.

- [ ] **Step 3: Implement**

Create `src/lib/rng.ts`:

```ts
/** Mulberry32 PRNG: fast, tiny, good enough for simulation. Returns a fn yielding [0,1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a hash of joined parts → a 32-bit uint seed. Stable across runs/processes. */
export function hashSeed(...parts: Array<string | number>): number {
  let h = 2166136261 >>> 0;
  const s = parts.join("|");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Convenience: a seeded generator from string/number keys. */
export function seededRng(...parts: Array<string | number>): () => number {
  return mulberry32(hashSeed(...parts));
}

/** Gaussian-ish noise in [-scale, scale] from a uniform rng (triangular approx). */
export function noise(rng: () => number, scale: number): number {
  return (rng() + rng() - 1) * scale;
}

/** Pick an element deterministically. */
export function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test:run -- src/lib/rng.test.ts`
Expected: PASS (all cases).

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: deterministic rng utilities"
```

### Task 1.3: Statistics (significance testing)

**Files:**
- Create: `src/lib/stats.ts`
- Test: `src/lib/stats.test.ts`

Why: the A/B result needs a real p-value so "winner" means something. We implement the normal CDF and a two-proportion z-test (for open-rate differences).

- [ ] **Step 1: Write the failing test**

Create `src/lib/stats.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { normalCdf, twoProportionZTest } from "./stats";

describe("normalCdf", () => {
  it("is 0.5 at 0", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 5);
  });
  it("matches known quantiles", () => {
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 3);
    expect(normalCdf(-1.96)).toBeCloseTo(0.025, 3);
  });
});

describe("twoProportionZTest", () => {
  it("returns a small p-value for a large, clear difference", () => {
    const { pValue } = twoProportionZTest(300, 500, 200, 500); // 60% vs 40%, n=500
    expect(pValue).toBeLessThan(0.001);
  });
  it("returns a large p-value for nearly identical proportions", () => {
    const { pValue } = twoProportionZTest(250, 500, 252, 500);
    expect(pValue).toBeGreaterThan(0.5);
  });
  it("handles degenerate zero-variance input without NaN", () => {
    const { z, pValue } = twoProportionZTest(0, 100, 0, 100);
    expect(Number.isNaN(z)).toBe(false);
    expect(pValue).toBe(1);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test:run -- src/lib/stats.test.ts`
Expected: FAIL — `Cannot find module './stats'`.

- [ ] **Step 3: Implement**

Create `src/lib/stats.ts`:

```ts
/** Standard normal CDF via Abramowitz & Stegun 7.1.26 (abs error < 7.5e-8). */
export function normalCdf(z: number): number {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989422804014327 * Math.exp((-z * z) / 2);
  const p =
    d *
    t *
    (0.319381530 +
      t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return z > 0 ? 1 - p : p;
}

export interface ZTestResult { z: number; pValue: number }

/** Two-proportion two-tailed z-test. x = successes, n = trials, for groups 1 and 2. */
export function twoProportionZTest(x1: number, n1: number, x2: number, n2: number): ZTestResult {
  if (n1 === 0 || n2 === 0) return { z: 0, pValue: 1 };
  const p1 = x1 / n1;
  const p2 = x2 / n2;
  const pPool = (x1 + x2) / (n1 + n2);
  const se = Math.sqrt(pPool * (1 - pPool) * (1 / n1 + 1 / n2));
  if (se === 0) return { z: 0, pValue: 1 };
  const z = (p1 - p2) / se;
  const pValue = 2 * (1 - normalCdf(Math.abs(z)));
  return { z, pValue };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test:run -- src/lib/stats.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: significance stats (normalCdf + two-proportion z-test)"
```

---

## Phase 2 — Synthetic twins, persistence, and the cohort dashboard

**Outcome:** generate N reproducible synthetic twins with granular traits, persist them in SQLite, and visualize the cohort. Demo beat #1.

### Task 2.1: Synthetic twin generator

**Files:**
- Create: `src/lib/sim/generator.ts`
- Test: `src/lib/sim/generator.test.ts`

Why: this is our stand-in for chatbot-derived profiles. Demographics are sampled independently; psychographics (emotion) **shift the behavioral traits** so the data is internally coherent (e.g. a "discouraged" twin has lower engagement + higher churn). A short synthetic conversation is templated from the twin's problem/motivation so the notification engine has something real to read.

- [ ] **Step 1: Write the failing test**

Create `src/lib/sim/generator.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { generateCohort } from "./generator";

describe("generateCohort", () => {
  it("creates exactly n twins with unique ids", () => {
    const twins = generateCohort(100, "seed-a");
    expect(twins).toHaveLength(100);
    expect(new Set(twins.map((t) => t.id)).size).toBe(100);
  });

  it("is fully deterministic for the same (n, seed)", () => {
    expect(generateCohort(20, "seed-a")).toEqual(generateCohort(20, "seed-a"));
  });

  it("diverges for different seeds", () => {
    expect(generateCohort(20, "seed-a")).not.toEqual(generateCohort(20, "seed-b"));
  });

  it("produces valid, in-range fields", () => {
    for (const t of generateCohort(200, "ranges")) {
      expect(t.age).toBeGreaterThanOrEqual(16);
      expect(t.age).toBeLessThanOrEqual(80);
      for (const v of Object.values(t.traits)) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
      expect(t.activeWindow.startHour).toBeGreaterThanOrEqual(0);
      expect(t.activeWindow.endHour).toBeLessThanOrEqual(24);
      expect(t.activeWindow.startHour).toBeLessThan(t.activeWindow.endHour);
      expect(t.conversation.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("encodes the emotion→trait correlation (discouraged ⇒ higher churn than motivated)", () => {
    const twins = generateCohort(2000, "corr");
    const avg = (state: string, key: "churnRisk" | "engagementPropensity") => {
      const g = twins.filter((t) => t.emotionalState === state);
      return g.reduce((s, t) => s + t.traits[key], 0) / g.length;
    };
    expect(avg("discouraged", "churnRisk")).toBeGreaterThan(avg("motivated", "churnRisk"));
    expect(avg("motivated", "engagementPropensity")).toBeGreaterThan(avg("discouraged", "engagementPropensity"));
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test:run -- src/lib/sim/generator.test.ts`
Expected: FAIL — `Cannot find module './generator'`.

- [ ] **Step 3: Implement**

Create `src/lib/sim/generator.ts`:

```ts
import type {
  Twin, Trait, Motivation, Problem, EmotionalState, Gender, ChatTurn, ActiveWindow,
} from "../types";
import { seededRng, noise, pick } from "../rng";

const NATIONALITIES = ["US","UK","Germany","Brazil","India","Japan","Nigeria","Mexico","France","Australia"] as const;
const LOCALES: Record<string, string> = {
  US:"en-US", UK:"en-GB", Germany:"de-DE", Brazil:"pt-BR", India:"en-IN",
  Japan:"ja-JP", Nigeria:"en-NG", Mexico:"es-MX", France:"fr-FR", Australia:"en-AU",
};
const MOTIVATIONS: Motivation[] = ["weight_loss","stress_relief","better_sleep","fitness","mindfulness","habit_building"];
const PROBLEMS: Problem[] = ["low_motivation","time_poor","anxiety","insomnia","plateau","loneliness"];
const EMOTIONS: EmotionalState[] = ["discouraged","hopeful","anxious","motivated","neutral","frustrated"];
const GENDERS: Gender[] = ["female","male","nonbinary"];

// Behavioral deltas applied per emotional state (keeps the synthetic data coherent).
const EMOTION_DELTA: Record<EmotionalState, Partial<Trait>> = {
  discouraged: { engagementPropensity: -0.22, churnRisk: +0.22, positivityBaseline: -0.25 },
  frustrated:  { engagementPropensity: -0.12, churnRisk: +0.18, positivityBaseline: -0.18 },
  anxious:     { notificationSensitivity: +0.18, positivityBaseline: -0.12, churnRisk: +0.08 },
  neutral:     {},
  hopeful:     { engagementPropensity: +0.12, positivityBaseline: +0.15, churnRisk: -0.10 },
  motivated:   { engagementPropensity: +0.24, positivityBaseline: +0.20, churnRisk: -0.20 },
};

// Active-window archetypes (local hours).
const WINDOWS: ActiveWindow[] = [
  { startHour: 6, endHour: 9 },   // early bird
  { startHour: 12, endHour: 14 }, // lunch
  { startHour: 18, endHour: 22 }, // evening
  { startHour: 21, endHour: 24 }, // night owl
];

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

function sampleTraits(rng: () => number, emotion: EmotionalState): Trait {
  const base: Trait = {
    engagementPropensity: 0.5 + noise(rng, 0.32),
    notificationSensitivity: 0.5 + noise(rng, 0.3),
    churnRisk: 0.4 + noise(rng, 0.3),
    positivityBaseline: 0.55 + noise(rng, 0.28),
    noveltySeeking: 0.5 + noise(rng, 0.32),
  };
  const d = EMOTION_DELTA[emotion];
  return {
    engagementPropensity: clamp01(base.engagementPropensity + (d.engagementPropensity ?? 0)),
    notificationSensitivity: clamp01(base.notificationSensitivity + (d.notificationSensitivity ?? 0)),
    churnRisk: clamp01(base.churnRisk + (d.churnRisk ?? 0)),
    positivityBaseline: clamp01(base.positivityBaseline + (d.positivityBaseline ?? 0)),
    noveltySeeking: clamp01(base.noveltySeeking + (d.noveltySeeking ?? 0)),
  };
}

const PROBLEM_OPENER: Record<Problem, string> = {
  low_motivation: "I keep starting strong then losing steam after a few days.",
  time_poor: "Honestly I barely have 10 minutes between work and the kids.",
  anxiety: "My head's been really noisy lately, hard to switch off.",
  insomnia: "I've been lying awake until 2am most nights this week.",
  plateau: "I've been consistent but the scale hasn't moved in three weeks.",
  loneliness: "Doing this alone is harder than I expected.",
};
const MOTIVATION_GOAL: Record<Motivation, string> = {
  weight_loss: "lose some weight before summer",
  stress_relief: "feel less wound-up by the evening",
  better_sleep: "actually sleep through the night",
  fitness: "get properly strong again",
  mindfulness: "be more present instead of doom-scrolling",
  habit_building: "make this a daily thing that sticks",
};

function buildConversation(rng: () => number, motivation: Motivation, problem: Problem): ChatTurn[] {
  return [
    { role: "user", text: PROBLEM_OPENER[problem] },
    { role: "assistant", text: `That's really common — and you're here, which counts. What would feel like a win for you right now?` },
    { role: "user", text: `I guess I just want to ${MOTIVATION_GOAL[motivation]}.` },
    { role: "assistant", text: `Let's make that small and repeatable so it survives a bad day. Want me to check in with you?` },
  ].slice(0, 2 + Math.floor(rng() * 3)); // 2..4 turns
}

export function generateCohort(n: number, seed: string): Twin[] {
  const twins: Twin[] = [];
  for (let i = 0; i < n; i++) {
    const rng = seededRng(seed, i);
    const nationality = pick(rng, NATIONALITIES);
    const emotionalState = pick(rng, EMOTIONS);
    const primaryMotivation = pick(rng, MOTIVATIONS);
    const primaryProblem = pick(rng, PROBLEMS);
    twins.push({
      id: `twin_${seed}_${i}`,
      age: 16 + Math.floor(rng() * 65), // 16..80
      gender: pick(rng, GENDERS),
      nationality,
      locale: LOCALES[nationality],
      primaryMotivation,
      primaryProblem,
      emotionalState,
      traits: sampleTraits(rng, emotionalState),
      activeWindow: pick(rng, WINDOWS),
      conversation: buildConversation(rng, primaryMotivation, primaryProblem),
    });
  }
  return twins;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test:run -- src/lib/sim/generator.test.ts`
Expected: PASS (all 5 cases, including the correlation check).

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: deterministic synthetic twin generator"
```

### Task 2.2: SQLite persistence layer

**Files:**
- Create: `src/lib/db.ts`
- Test: `src/lib/db.test.ts`

Why: durable state for the cohort and (later) campaign/calibration. We store twins in a table with JSON columns and keep a generic `kv` table for serialized state blobs.

- [ ] **Step 1: Write the failing test**

Create `src/lib/db.test.ts`:

```ts
import { describe, it, expect, beforeEach } from "vitest";
import { openDb, saveCohort, getCohort, countTwins, clearCohort, kvGet, kvSet } from "./db";
import { generateCohort } from "./sim/generator";
import type Database from "better-sqlite3";

let db: Database.Database;
beforeEach(() => {
  db = openDb(":memory:"); // fresh in-memory db per test
});

describe("cohort persistence", () => {
  it("round-trips a cohort", () => {
    const twins = generateCohort(10, "db");
    saveCohort(db, twins);
    expect(countTwins(db)).toBe(10);
    const loaded = getCohort(db);
    expect(loaded).toHaveLength(10);
    // deep equality of one twin proves JSON columns parse back correctly
    const original = twins.find((t) => t.id === loaded[0].id)!;
    expect(loaded[0]).toEqual(original);
  });

  it("clears and replaces on save", () => {
    saveCohort(db, generateCohort(5, "a"));
    saveCohort(db, generateCohort(3, "b"));
    expect(countTwins(db)).toBe(3); // replace semantics
  });
});

describe("kv store", () => {
  it("round-trips JSON values", () => {
    kvSet(db, "campaign", { generation: 2, foo: [1, 2, 3] });
    expect(kvGet<{ generation: number }>(db, "campaign")).toEqual({ generation: 2, foo: [1, 2, 3] });
  });
  it("returns null for missing keys", () => {
    expect(kvGet(db, "nope")).toBeNull();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test:run -- src/lib/db.test.ts`
Expected: FAIL — `Cannot find module './db'`.

- [ ] **Step 3: Implement**

Create `src/lib/db.ts`:

```ts
import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import type { Twin } from "./types";

/** Open (and initialize) a database. Use ":memory:" in tests. */
export function openDb(path: string): Database.Database {
  if (path !== ":memory:") mkdirSync(dirname(path), { recursive: true });
  const db = new Database(path);
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS twins (
      id TEXT PRIMARY KEY,
      age INTEGER, gender TEXT, nationality TEXT, locale TEXT,
      primaryMotivation TEXT, primaryProblem TEXT, emotionalState TEXT,
      traits TEXT, activeWindow TEXT, conversation TEXT
    );
    CREATE TABLE IF NOT EXISTS kv (key TEXT PRIMARY KEY, value TEXT);
  `);
  return db;
}

let _db: Database.Database | null = null;
/** Singleton file db for server routes/scripts. */
export function getDb(): Database.Database {
  if (!_db) _db = openDb(process.env.DB_PATH ?? "data/lab.db");
  return _db;
}

export function saveCohort(db: Database.Database, twins: Twin[]): void {
  const insert = db.prepare(`
    INSERT INTO twins (id, age, gender, nationality, locale, primaryMotivation,
      primaryProblem, emotionalState, traits, activeWindow, conversation)
    VALUES (@id, @age, @gender, @nationality, @locale, @primaryMotivation,
      @primaryProblem, @emotionalState, @traits, @activeWindow, @conversation)
  `);
  const tx = db.transaction((rows: Twin[]) => {
    db.prepare("DELETE FROM twins").run();
    for (const t of rows) {
      insert.run({
        ...t,
        traits: JSON.stringify(t.traits),
        activeWindow: JSON.stringify(t.activeWindow),
        conversation: JSON.stringify(t.conversation),
      });
    }
  });
  tx(twins);
}

interface TwinRow {
  id: string; age: number; gender: string; nationality: string; locale: string;
  primaryMotivation: string; primaryProblem: string; emotionalState: string;
  traits: string; activeWindow: string; conversation: string;
}

export function getCohort(db: Database.Database): Twin[] {
  const rows = db.prepare("SELECT * FROM twins").all() as TwinRow[];
  return rows.map((r) => ({
    id: r.id, age: r.age, gender: r.gender as Twin["gender"],
    nationality: r.nationality, locale: r.locale,
    primaryMotivation: r.primaryMotivation as Twin["primaryMotivation"],
    primaryProblem: r.primaryProblem as Twin["primaryProblem"],
    emotionalState: r.emotionalState as Twin["emotionalState"],
    traits: JSON.parse(r.traits),
    activeWindow: JSON.parse(r.activeWindow),
    conversation: JSON.parse(r.conversation),
  }));
}

export function countTwins(db: Database.Database): number {
  return (db.prepare("SELECT COUNT(*) AS c FROM twins").get() as { c: number }).c;
}

export function clearCohort(db: Database.Database): void {
  db.prepare("DELETE FROM twins").run();
}

export function kvSet(db: Database.Database, key: string, value: unknown): void {
  db.prepare("INSERT INTO kv (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
    .run(key, JSON.stringify(value));
}

export function kvGet<T>(db: Database.Database, key: string): T | null {
  const row = db.prepare("SELECT value FROM kv WHERE key = ?").get(key) as { value: string } | undefined;
  return row ? (JSON.parse(row.value) as T) : null;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test:run -- src/lib/db.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: sqlite persistence (twins + kv store)"
```

### Task 2.3: Aggregation helpers for charts

**Files:**
- Create: `src/lib/aggregate.ts`
- Test: `src/lib/aggregate.test.ts`

Why: keep chart-data shaping as pure, tested functions so the UI components stay dumb.

- [ ] **Step 1: Write the failing test**

Create `src/lib/aggregate.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { countBy, histogram } from "./aggregate";

describe("countBy", () => {
  it("counts occurrences by key and sorts desc", () => {
    const out = countBy(["a", "b", "a", "a", "b", "c"], (x) => x);
    expect(out[0]).toEqual({ key: "a", count: 3 });
    expect(out).toHaveLength(3);
  });
});

describe("histogram", () => {
  it("bins numeric values into labelled buckets", () => {
    const out = histogram([16, 25, 35, 80], 16, 80, 4);
    expect(out.reduce((s, b) => s + b.count, 0)).toBe(4);
    expect(out).toHaveLength(4);
    expect(out[0].label).toBe("16–32");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test:run -- src/lib/aggregate.test.ts`
Expected: FAIL — `Cannot find module './aggregate'`.

- [ ] **Step 3: Implement**

Create `src/lib/aggregate.ts`:

```ts
export interface CountBucket { key: string; count: number }

export function countBy<T>(items: T[], keyFn: (t: T) => string): CountBucket[] {
  const m = new Map<string, number>();
  for (const it of items) {
    const k = keyFn(it);
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);
}

export interface HistBucket { label: string; count: number }

export function histogram(values: number[], min: number, max: number, bins: number): HistBucket[] {
  const width = (max - min) / bins;
  const out: HistBucket[] = Array.from({ length: bins }, (_, i) => ({
    label: `${Math.round(min + i * width)}–${Math.round(min + (i + 1) * width)}`,
    count: 0,
  }));
  for (const v of values) {
    const idx = Math.min(bins - 1, Math.max(0, Math.floor((v - min) / width)));
    out[idx].count++;
  }
  return out;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test:run -- src/lib/aggregate.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: chart aggregation helpers"
```

### Task 2.4: Cohort API route

**Files:**
- Create: `src/app/api/cohort/route.ts`

Why: `GET` returns the persisted cohort; `POST { size, seed }` generates and stores a new one. Thin handler over Phase-2 lib.

- [ ] **Step 1: Implement the route**

Create `src/app/api/cohort/route.ts`:

```ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, getCohort, saveCohort, countTwins } from "@/lib/db";
import { generateCohort } from "@/lib/sim/generator";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getDb();
  return NextResponse.json({ count: countTwins(db), twins: getCohort(db) });
}

const Body = z.object({
  size: z.number().int().min(10).max(5000).default(1000),
  seed: z.string().min(1).default("demo"),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { size, seed } = parsed.data;
  const db = getDb();
  const twins = generateCohort(size, seed);
  saveCohort(db, twins);
  return NextResponse.json({ count: twins.length, seed, size });
}
```

- [ ] **Step 2: Verify with the dev server**

Run in one terminal: `npm run dev`. In another:

```bash
curl -s -X POST localhost:3000/api/cohort -H 'content-type: application/json' -d '{"size":500,"seed":"demo"}'
curl -s localhost:3000/api/cohort | head -c 200
```

Expected: the POST returns `{"count":500,"seed":"demo","size":500}`; the GET returns JSON starting with `{"count":500,"twins":[...`.

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: cohort api route (generate + fetch)"
```

### Task 2.5: Cohort dashboard UI

**Files:**
- Create: `src/components/nav.tsx`
- Create: `src/components/stat-card.tsx`
- Create: `src/components/distribution-chart.tsx`
- Create: `src/app/cohort/page.tsx`
- Modify: `src/app/layout.tsx` (mount `<Nav/>`)

> Implementation tip: run the **frontend-design skill** before writing these so the palette/typography is intentional. Keep charts to one accent color per metric; avoid rainbow defaults.

- [ ] **Step 1: Shared nav**

Create `src/components/nav.tsx`:

```tsx
"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/", label: "Overview" },
  { href: "/cohort", label: "Cohort" },
  { href: "/notifications", label: "Notifications" },
  { href: "/experiments", label: "Experiments" },
  { href: "/campaign", label: "Campaign" },
  { href: "/calibration", label: "Calibration" },
];

export function Nav() {
  const path = usePathname();
  return (
    <nav className="flex items-center gap-1 border-b px-6 py-3">
      <span className="mr-4 font-semibold tracking-tight">Twin Lab</span>
      {LINKS.map((l) => (
        <Link
          key={l.href}
          href={l.href}
          className={cn(
            "rounded-md px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted",
            path === l.href && "bg-muted font-medium text-foreground",
          )}
        >
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
```

- [ ] **Step 2: Stat card**

Create `src/components/stat-card.tsx`:

```tsx
import { Card, CardContent } from "@/components/ui/card";

export function StatCard({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card>
      <CardContent className="p-4">
        <div className="text-xs uppercase tracking-wide text-muted-foreground">{label}</div>
        <div className="mt-1 text-2xl font-semibold tabular-nums">{value}</div>
        {hint && <div className="mt-0.5 text-xs text-muted-foreground">{hint}</div>}
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 3: Distribution chart**

Create `src/components/distribution-chart.tsx`:

```tsx
"use client";
import { Bar, BarChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export function DistributionChart({
  title, data, color = "hsl(var(--primary))",
}: {
  title: string;
  data: { label: string; count: number }[];
  color?: string;
}) {
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">{title}</CardTitle></CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={data} margin={{ top: 4, right: 8, bottom: 4, left: -16 }}>
            <XAxis dataKey="label" tick={{ fontSize: 11 }} interval={0} angle={-20} textAnchor="end" height={50} />
            <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="count" fill={color} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 4: Cohort page**

Create `src/app/cohort/page.tsx`:

```tsx
"use client";
import { useEffect, useState } from "react";
import type { Twin } from "@/lib/types";
import { countBy, histogram } from "@/lib/aggregate";
import { StatCard } from "@/components/stat-card";
import { DistributionChart } from "@/components/distribution-chart";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function CohortPage() {
  const [twins, setTwins] = useState<Twin[]>([]);
  const [size, setSize] = useState(1000);
  const [seed, setSeed] = useState("demo");
  const [loading, setLoading] = useState(false);

  async function load() {
    const r = await fetch("/api/cohort");
    const j = await r.json();
    setTwins(j.twins ?? []);
  }
  useEffect(() => { load(); }, []);

  async function generate() {
    setLoading(true);
    await fetch("/api/cohort", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ size, seed }),
    });
    await load();
    setLoading(false);
  }

  const avgAge = twins.length ? Math.round(twins.reduce((s, t) => s + t.age, 0) / twins.length) : 0;
  const topMotivation = countBy(twins, (t) => t.primaryMotivation)[0]?.key ?? "—";

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid gap-1">
          <Label htmlFor="size">Cohort size</Label>
          <Input id="size" type="number" className="w-28" value={size}
            onChange={(e) => setSize(Number(e.target.value))} />
        </div>
        <div className="grid gap-1">
          <Label htmlFor="seed">Seed</Label>
          <Input id="seed" className="w-40" value={seed} onChange={(e) => setSeed(e.target.value)} />
        </div>
        <Button onClick={generate} disabled={loading}>{loading ? "Generating…" : "Generate cohort"}</Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Twins" value={twins.length} />
        <StatCard label="Avg age" value={avgAge} />
        <StatCard label="Top motivation" value={topMotivation.replace("_", " ")} />
        <StatCard label="Nationalities" value={new Set(twins.map((t) => t.nationality)).size} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <DistributionChart title="Age" data={histogram(twins.map((t) => t.age), 16, 80, 8)} />
        <DistributionChart title="Motivation"
          data={countBy(twins, (t) => t.primaryMotivation.replace("_", " ")).map((b) => ({ label: b.key, count: b.count }))} />
        <DistributionChart title="Emotional state"
          data={countBy(twins, (t) => t.emotionalState).map((b) => ({ label: b.key, count: b.count }))} />
        <DistributionChart title="Nationality"
          data={countBy(twins, (t) => t.nationality).map((b) => ({ label: b.key, count: b.count }))} />
      </div>
    </main>
  );
}
```

- [ ] **Step 5: Mount the nav in the layout**

Modify `src/app/layout.tsx` — import and render `<Nav/>` at the top of `<body>`, above `{children}`:

```tsx
import { Nav } from "@/components/nav";
// ...inside <body className={...}>
//   <Nav />
//   {children}
```

(Concretely: add `import { Nav } from "@/components/nav";` near the other imports, and place `<Nav />` as the first child inside the existing `<body>` element, immediately before `{children}`.)

- [ ] **Step 6: Verify manually**

Run: `npm run dev`, open `http://localhost:3000/cohort`, click **Generate cohort**.
Expected: four stat cards populate and four charts render (age histogram + three category bars). Changing the seed and regenerating changes the distributions; the same seed reproduces them.

- [ ] **Step 7: Commit**

```bash
git add -A && git commit -m "feat: cohort dashboard ui"
```

---

## Phase 3 — The notification engine (the product feature)

**Outcome:** given a twin + a strategy, produce a personalized notification (title, body, rationale) and a send time. Works fully offline (deterministic mock) and via a real OpenAI-compatible LLM. Demo beat #2.

### Task 3.1: Strategies (the A/B "genome") + system prompts

**Files:**
- Create: `src/lib/strategies.ts`
- Test: `src/lib/strategies.test.ts`

Why: a `Strategy` is the unit we test and later evolve. `makeStrategy` builds one with a stable id derived from its genome; `SEED_STRATEGIES` is the initial A/B pair.

- [ ] **Step 1: Write the failing test**

Create `src/lib/strategies.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { makeStrategy, systemPromptFor, SEED_STRATEGIES } from "./strategies";

describe("makeStrategy", () => {
  it("derives a stable id from the genome", () => {
    const a = makeStrategy({ tone: "warm", timingPolicy: "predicted_peak", personalizationDepth: 2 });
    const b = makeStrategy({ tone: "warm", timingPolicy: "predicted_peak", personalizationDepth: 2 });
    expect(a.id).toBe(b.id);
  });
  it("gives different ids to different genomes", () => {
    const a = makeStrategy({ tone: "warm", timingPolicy: "predicted_peak", personalizationDepth: 2 });
    const b = makeStrategy({ tone: "coach", timingPolicy: "predicted_peak", personalizationDepth: 2 });
    expect(a.id).not.toBe(b.id);
  });
  it("embeds tone + depth guidance in the system prompt", () => {
    const s = makeStrategy({ tone: "coach", timingPolicy: "fixed_morning", personalizationDepth: 0 });
    expect(s.systemPrompt.toLowerCase()).toContain("coach");
    expect(s.systemPrompt.toLowerCase()).toContain("generic");
  });
});

describe("SEED_STRATEGIES", () => {
  it("is a distinct A/B pair at generation 0", () => {
    expect(SEED_STRATEGIES).toHaveLength(2);
    expect(SEED_STRATEGIES[0].id).not.toBe(SEED_STRATEGIES[1].id);
    expect(SEED_STRATEGIES.every((s) => s.generation === 0)).toBe(true);
  });
});

describe("systemPromptFor", () => {
  it("varies guidance by depth", () => {
    expect(systemPromptFor("warm", 0)).not.toBe(systemPromptFor("warm", 2));
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test:run -- src/lib/strategies.test.ts`
Expected: FAIL — `Cannot find module './strategies'`.

- [ ] **Step 3: Implement**

Create `src/lib/strategies.ts`:

```ts
import type { Strategy, Tone, TimingPolicy } from "./types";
import { hashSeed } from "./rng";

const TONE_GUIDE: Record<Tone, string> = {
  warm: "Write like a kind friend: gentle, encouraging, first-name energy.",
  coach: "Write like a no-nonsense coach: direct, motivating, action-first.",
  clinical: "Write like a calm clinician: precise, factual, reassuring.",
  playful: "Write with light, playful energy: a wink, one emoji at most.",
};

export function systemPromptFor(tone: Tone, depth: 0 | 1 | 2): string {
  const depthGuide =
    depth === 0
      ? "Do not reference personal details; keep it generic."
      : depth === 1
      ? "Reference the user's stated goal/motivation."
      : "Reference the user's specific problem and goal from their chat history.";
  return [
    "You write a single push notification for a wellness app.",
    TONE_GUIDE[tone],
    depthGuide,
    "Keep the body under the given character limit.",
    'Return STRICT JSON: {"title": string, "body": string, "rationale": string}.',
    "rationale: one sentence on why this copy/timing should land for this user.",
  ].join(" ");
}

export interface StrategySpec {
  tone: Tone;
  timingPolicy: TimingPolicy;
  personalizationDepth: 0 | 1 | 2;
  maxLength?: number;
  label?: string;
  generation?: number;
  parentId?: string;
}

export function makeStrategy(spec: StrategySpec): Strategy {
  const maxLength = spec.maxLength ?? 140;
  const generation = spec.generation ?? 0;
  const id = `s_${hashSeed(spec.tone, spec.timingPolicy, spec.personalizationDepth, maxLength, generation, spec.parentId ?? "")}`;
  const label = spec.label ?? `${spec.tone}/${spec.timingPolicy}/d${spec.personalizationDepth}`;
  return {
    id, label,
    tone: spec.tone,
    timingPolicy: spec.timingPolicy,
    personalizationDepth: spec.personalizationDepth,
    maxLength,
    systemPrompt: systemPromptFor(spec.tone, spec.personalizationDepth),
    generation,
    parentId: spec.parentId,
  };
}

export const SEED_STRATEGIES: Strategy[] = [
  makeStrategy({ tone: "warm", timingPolicy: "fixed_morning", personalizationDepth: 1, label: "Control" }),
  makeStrategy({ tone: "coach", timingPolicy: "active_window", personalizationDepth: 2, label: "Variant B" }),
];
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test:run -- src/lib/strategies.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: notification strategies + system prompts"
```

### Task 3.2: LLM provider (offline mock + OpenAI)

**Files:**
- Create: `src/lib/llm.ts`
- Test: `src/lib/llm.test.ts`

Why: one seam for all model calls. `MockProvider` is deterministic copy from templates (drives every large/offline run); `OpenAiProvider` is the real path; `getProvider()` picks Mock when there is no API key. Mirrors the offline-mode trick from this repo's Python `sims/` prototype.

- [ ] **Step 1: Write the failing test**

Create `src/lib/llm.test.ts`:

```ts
import { describe, it, expect, beforeEach } from "vitest";
import { MockProvider, getProvider } from "./llm";
import { makeStrategy } from "./strategies";
import { generateCohort } from "./sim/generator";

const twin = generateCohort(1, "llm")[0];

describe("MockProvider", () => {
  const p = new MockProvider();
  it("reports offline mode", () => {
    expect(p.mode).toBe("offline");
  });
  it("is deterministic for the same twin+strategy", async () => {
    const s = makeStrategy({ tone: "warm", timingPolicy: "predicted_peak", personalizationDepth: 2 });
    expect(await p.draftNotification({ twin, strategy: s })).toEqual(await p.draftNotification({ twin, strategy: s }));
  });
  it("respects personalization depth (depth 2 references the problem, depth 0 does not)", async () => {
    const deep = await p.draftNotification({ twin, strategy: makeStrategy({ tone: "warm", timingPolicy: "predicted_peak", personalizationDepth: 2 }) });
    const generic = await p.draftNotification({ twin, strategy: makeStrategy({ tone: "warm", timingPolicy: "predicted_peak", personalizationDepth: 0 }) });
    expect(deep.body.length).toBeGreaterThan(0);
    expect(deep.body).not.toBe(generic.body);
  });
});

describe("getProvider", () => {
  beforeEach(() => { delete process.env.LLM_API_KEY; });
  it("falls back to offline with no key", () => {
    expect(getProvider().mode).toBe("offline");
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test:run -- src/lib/llm.test.ts`
Expected: FAIL — `Cannot find module './llm'`.

- [ ] **Step 3: Implement**

Create `src/lib/llm.ts`:

```ts
import type { Twin, Strategy, Motivation, Problem, ExperimentResult } from "./types";
import { hashSeed } from "./rng";

export interface NotificationDraft { title: string; body: string; rationale: string }

export interface LlmProvider {
  readonly mode: "offline" | "live";
  draftNotification(input: { twin: Twin; strategy: Strategy }): Promise<NotificationDraft>;
  analyzeExperiment(input: { result: ExperimentResult }): Promise<string>;
}

// ---- offline copy templates -------------------------------------------------

const TITLE: Record<Strategy["tone"], string> = {
  warm: "A small moment for you",
  coach: "Let's go — 2 minutes",
  clinical: "Your daily check-in",
  playful: "psst… your turn 👋",
};
const GOAL_PHRASE: Record<Motivation, string> = {
  weight_loss: "your weight-loss goal",
  stress_relief: "feeling less wound-up",
  better_sleep: "sleeping through the night",
  fitness: "getting strong again",
  mindfulness: "staying present today",
  habit_building: "keeping your streak alive",
};
const PROBLEM_PHRASE: Record<Problem, string> = {
  low_motivation: "the motivation dips you mentioned",
  time_poor: "your packed schedule",
  anxiety: "the noisy-head days",
  insomnia: "those 2am wake-ups",
  plateau: "the plateau you're pushing through",
  loneliness: "doing this solo",
};

export class MockProvider implements LlmProvider {
  readonly mode = "offline" as const;

  async draftNotification({ twin, strategy }: { twin: Twin; strategy: Strategy }): Promise<NotificationDraft> {
    const goal = GOAL_PHRASE[twin.primaryMotivation];
    const problem = PROBLEM_PHRASE[twin.primaryProblem];
    const variant = hashSeed(twin.id, strategy.id) % 2; // stable copy variation
    let body: string;
    if (strategy.personalizationDepth === 0) {
      body = variant === 0
        ? "Two quiet minutes for yourself — that's all today asks."
        : "A tiny reset is waiting whenever you are.";
    } else if (strategy.personalizationDepth === 1) {
      body = variant === 0
        ? `Two minutes toward ${goal} — want to start now?`
        : `Small step, big streak: a moment for ${goal}?`;
    } else {
      body = variant === 0
        ? `Thinking about ${problem}. One tiny step toward ${goal} — ready?`
        : `Remember ${problem}? Two minutes toward ${goal} can shift the day.`;
    }
    return {
      title: TITLE[strategy.tone],
      body,
      rationale: `${strategy.tone} tone for a ${twin.emotionalState} user; depth ${strategy.personalizationDepth}; timed via ${strategy.timingPolicy}.`,
    };
  }

  async analyzeExperiment({ result }: { result: ExperimentResult }): Promise<string> {
    const w = result.winner;
    if (!w) return "No clear winner yet — variants are within noise.";
    return (
      `**${w.label}** leads with a composite score of ${w.compositeScore.toFixed(3)} ` +
      `(${(result.liftPct ?? 0).toFixed(1)}% lift vs control, p=${(result.pValueOpenRate ?? 1).toFixed(4)}). ` +
      `It pairs the tone and timing that best matched this cohort's active windows and emotional states.`
    );
  }
}

// ---- live OpenAI-compatible provider ---------------------------------------

function buildUserPrompt(twin: Twin, strategy: Strategy): string {
  const lines = [
    `User: age ${twin.age}, ${twin.nationality}, motivation=${twin.primaryMotivation}, problem=${twin.primaryProblem}, mood=${twin.emotionalState}.`,
    `Character limit: ${strategy.maxLength}.`,
  ];
  if (strategy.personalizationDepth >= 2) {
    lines.push("Recent chat:");
    for (const t of twin.conversation) lines.push(`${t.role}: ${t.text}`);
  }
  return lines.join("\n");
}

function parseDraft(raw: string): NotificationDraft {
  const m = raw.match(/\{[\s\S]*\}/);
  if (m) {
    try {
      const o = JSON.parse(m[0]);
      if (o.title && o.body) return { title: String(o.title), body: String(o.body), rationale: String(o.rationale ?? "") };
    } catch { /* fall through */ }
  }
  return { title: "Check-in", body: raw.slice(0, 140).trim(), rationale: "(model freeform output)" };
}

export class OpenAiProvider implements LlmProvider {
  readonly mode = "live" as const;
  private model: string;
  // Lazy import keeps the openai dep out of offline/test paths.
  private clientPromise: Promise<import("openai").default>;

  constructor() {
    this.model = process.env.LLM_MODEL_NAME || "gpt-4o-mini";
    this.clientPromise = import("openai").then(
      (m) => new m.default({ apiKey: process.env.LLM_API_KEY!, baseURL: process.env.LLM_BASE_URL || undefined }),
    );
  }

  async draftNotification({ twin, strategy }: { twin: Twin; strategy: Strategy }): Promise<NotificationDraft> {
    const client = await this.clientPromise;
    const resp = await client.chat.completions.create({
      model: this.model,
      temperature: 0.8,
      messages: [
        { role: "system", content: strategy.systemPrompt },
        { role: "user", content: buildUserPrompt(twin, strategy) },
      ],
    });
    return parseDraft(resp.choices[0]?.message?.content ?? "");
  }

  async analyzeExperiment({ result }: { result: ExperimentResult }): Promise<string> {
    const client = await this.clientPromise;
    const resp = await client.chat.completions.create({
      model: this.model,
      temperature: 0.4,
      messages: [
        { role: "system", content: "You are an analyst. In 3-4 sentences of markdown, explain which notification variant won and why, referencing the metrics." },
        { role: "user", content: JSON.stringify(result.variants) },
      ],
    });
    return resp.choices[0]?.message?.content ?? "";
  }
}

export function getProvider(): LlmProvider {
  return process.env.LLM_API_KEY ? new OpenAiProvider() : new MockProvider();
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test:run -- src/lib/llm.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: llm provider (offline mock + openai)"
```

### Task 3.3: Timing model + notification assembly

**Files:**
- Create: `src/lib/sim/timing.ts`
- Create: `src/lib/notification.ts`
- Test: `src/lib/notification.test.ts`

Why: `timing.ts` defines each twin's `peakHour` and a `computeTimingFit` used by both the send-time policies and (next phase) the reaction model — so "predicted_peak" can genuinely beat "fixed_morning." `notification.ts` ties draft + timing into a `Notification`.

- [ ] **Step 1: Write the failing test**

Create `src/lib/notification.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { buildSendHour, generateNotification } from "./notification";
import { peakHourFor, computeTimingFit } from "./sim/timing";
import { makeStrategy } from "./strategies";
import { generateCohort } from "./sim/generator";
import { MockProvider } from "./llm";

const twin = generateCohort(1, "notif")[0];

describe("buildSendHour", () => {
  it("uses fixed hours for fixed policies", () => {
    expect(buildSendHour(makeStrategy({ tone: "warm", timingPolicy: "fixed_morning", personalizationDepth: 0 }), twin)).toBe(8);
    expect(buildSendHour(makeStrategy({ tone: "warm", timingPolicy: "fixed_evening", personalizationDepth: 0 }), twin)).toBe(20);
  });
  it("uses the active-window midpoint", () => {
    const s = makeStrategy({ tone: "warm", timingPolicy: "active_window", personalizationDepth: 0 });
    const mid = Math.round((twin.activeWindow.startHour + twin.activeWindow.endHour) / 2);
    expect(buildSendHour(s, twin)).toBe(mid);
  });
  it("predicted_peak lands inside the active window", () => {
    const h = peakHourFor(twin);
    expect(h).toBeGreaterThanOrEqual(twin.activeWindow.startHour);
    expect(h).toBeLessThanOrEqual(twin.activeWindow.endHour);
  });
});

describe("computeTimingFit", () => {
  it("is 1 at the peak hour and decays with distance", () => {
    const peak = peakHourFor(twin);
    expect(computeTimingFit(peak, twin)).toBeCloseTo(1, 5);
    expect(computeTimingFit(peak, twin)).toBeGreaterThan(computeTimingFit(peak + 3, twin));
    expect(computeTimingFit(peak + 8, twin)).toBe(0);
  });
});

describe("generateNotification", () => {
  it("returns a well-formed notification within maxLength", async () => {
    const s = makeStrategy({ tone: "coach", timingPolicy: "predicted_peak", personalizationDepth: 2, maxLength: 80 });
    const n = await generateNotification(twin, s, new MockProvider());
    expect(n.twinId).toBe(twin.id);
    expect(n.strategyId).toBe(s.id);
    expect(n.body.length).toBeLessThanOrEqual(81); // 80 + ellipsis
    expect(n.sendHourLocal).toBe(peakHourFor(twin));
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test:run -- src/lib/notification.test.ts`
Expected: FAIL — `Cannot find module './notification'`.

- [ ] **Step 3: Implement timing**

Create `src/lib/sim/timing.ts`:

```ts
import type { Twin } from "../types";

/** The single best moment for this twin, inside their active window. */
export function peakHourFor(twin: Twin): number {
  const { startHour, endHour } = twin.activeWindow;
  const span = endHour - startHour;
  return Math.round(startHour + span * (0.4 + 0.2 * twin.traits.noveltySeeking));
}

function circularDist(a: number, b: number): number {
  const d = Math.abs(a - b) % 24;
  return Math.min(d, 24 - d);
}

/** 1 at the peak, decaying linearly to 0 by 6 hours away (circular over 24h). */
export function computeTimingFit(sendHour: number, twin: Twin): number {
  return Math.max(0, 1 - circularDist(sendHour, peakHourFor(twin)) / 6);
}
```

- [ ] **Step 4: Implement notification assembly**

Create `src/lib/notification.ts`:

```ts
import type { Twin, Strategy, Notification } from "./types";
import type { LlmProvider } from "./llm";
import { peakHourFor } from "./sim/timing";

export function buildSendHour(strategy: Strategy, twin: Twin): number {
  switch (strategy.timingPolicy) {
    case "fixed_morning": return 8;
    case "fixed_evening": return 20;
    case "active_window": return Math.round((twin.activeWindow.startHour + twin.activeWindow.endHour) / 2);
    case "predicted_peak": return peakHourFor(twin);
  }
}

export async function generateNotification(
  twin: Twin, strategy: Strategy, provider: LlmProvider,
): Promise<Notification> {
  const draft = await provider.draftNotification({ twin, strategy });
  const body =
    draft.body.length > strategy.maxLength
      ? draft.body.slice(0, strategy.maxLength).trimEnd() + "…"
      : draft.body;
  return {
    twinId: twin.id,
    strategyId: strategy.id,
    title: draft.title,
    body,
    rationale: draft.rationale,
    sendHourLocal: buildSendHour(strategy, twin),
  };
}
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `npm run test:run -- src/lib/notification.test.ts`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add -A && git commit -m "feat: timing model + notification assembly"
```

### Task 3.4: Notifications API route

**Files:**
- Create: `src/app/api/notifications/route.ts`

- [ ] **Step 1: Implement the route**

Create `src/app/api/notifications/route.ts`:

```ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, getCohort } from "@/lib/db";
import { makeStrategy } from "@/lib/strategies";
import { generateNotification } from "@/lib/notification";
import { getProvider } from "@/lib/llm";

export const dynamic = "force-dynamic";

const Body = z.object({
  twinId: z.string().optional(), // omit ⇒ first twin
  tone: z.enum(["warm", "coach", "clinical", "playful"]).default("warm"),
  timingPolicy: z.enum(["fixed_morning", "fixed_evening", "active_window", "predicted_peak"]).default("predicted_peak"),
  personalizationDepth: z.union([z.literal(0), z.literal(1), z.literal(2)]).default(2),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const cohort = getCohort(getDb());
  if (cohort.length === 0) return NextResponse.json({ error: "No cohort. Generate one first." }, { status: 400 });

  const { twinId, ...spec } = parsed.data;
  const twin = cohort.find((t) => t.id === twinId) ?? cohort[0];
  const strategy = makeStrategy(spec);
  const provider = getProvider();
  const notification = await generateNotification(twin, strategy, provider);
  return NextResponse.json({ twin, strategy, notification, mode: provider.mode });
}
```

- [ ] **Step 2: Verify with curl**

With `npm run dev` running and a cohort generated (Task 2.4):

```bash
curl -s -X POST localhost:3000/api/notifications \
  -H 'content-type: application/json' \
  -d '{"tone":"coach","timingPolicy":"predicted_peak","personalizationDepth":2}'
```

Expected: JSON containing `notification.title`, `notification.body`, `notification.sendHourLocal` (a number 0–24), `notification.rationale`, and `"mode":"offline"`.

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: notifications api route"
```

### Task 3.5: Notifications playground UI

**Files:**
- Create: `src/components/twin-card.tsx`
- Create: `src/app/notifications/page.tsx`

- [ ] **Step 1: Twin card**

Create `src/components/twin-card.tsx`:

```tsx
import type { Twin } from "@/lib/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export function TwinCard({ twin }: { twin: Twin }) {
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">{twin.id}</CardTitle>
        <div className="flex flex-wrap gap-1 pt-1">
          <Badge variant="secondary">{twin.age}</Badge>
          <Badge variant="secondary">{twin.nationality}</Badge>
          <Badge variant="secondary">{twin.primaryMotivation.replace("_", " ")}</Badge>
          <Badge variant="secondary">{twin.primaryProblem.replace("_", " ")}</Badge>
          <Badge>{twin.emotionalState}</Badge>
        </div>
      </CardHeader>
      <CardContent>
        <div className="space-y-1.5 text-sm">
          {twin.conversation.map((t, i) => (
            <div key={i} className={t.role === "user" ? "text-foreground" : "text-muted-foreground"}>
              <span className="font-medium">{t.role === "user" ? "User" : "Coach"}:</span> {t.text}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
```

- [ ] **Step 2: Notifications page**

Create `src/app/notifications/page.tsx`:

```tsx
"use client";
import { useEffect, useState } from "react";
import type { Twin, Notification, Strategy } from "@/lib/types";
import { TwinCard } from "@/components/twin-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";

const TONES = ["warm", "coach", "clinical", "playful"] as const;
const TIMINGS = ["fixed_morning", "fixed_evening", "active_window", "predicted_peak"] as const;

export default function NotificationsPage() {
  const [cohort, setCohort] = useState<Twin[]>([]);
  const [twinId, setTwinId] = useState<string>("");
  const [tone, setTone] = useState<(typeof TONES)[number]>("warm");
  const [timingPolicy, setTimingPolicy] = useState<(typeof TIMINGS)[number]>("predicted_peak");
  const [depth, setDepth] = useState<0 | 1 | 2>(2);
  const [result, setResult] = useState<{ twin: Twin; strategy: Strategy; notification: Notification; mode: string } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/cohort").then((r) => r.json()).then((j) => {
      setCohort(j.twins ?? []);
      if (j.twins?.[0]) setTwinId(j.twins[0].id);
    });
  }, []);

  async function generate() {
    setLoading(true);
    const r = await fetch("/api/notifications", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ twinId, tone, timingPolicy, personalizationDepth: depth }),
    });
    setResult(await r.json());
    setLoading(false);
  }

  const selected = cohort.find((t) => t.id === twinId);

  return (
    <main className="mx-auto grid max-w-6xl gap-6 p-6 md:grid-cols-2">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={twinId} onValueChange={setTwinId}>
            <SelectTrigger className="w-56"><SelectValue placeholder="Pick a twin" /></SelectTrigger>
            <SelectContent>
              {cohort.slice(0, 50).map((t) => (
                <SelectItem key={t.id} value={t.id}>{t.id} · {t.emotionalState}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {selected && <TwinCard twin={selected} />}
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm">Strategy</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-2">
            <Select value={tone} onValueChange={(v) => setTone(v as typeof tone)}>
              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
              <SelectContent>{TONES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={timingPolicy} onValueChange={(v) => setTimingPolicy(v as typeof timingPolicy)}>
              <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
              <SelectContent>{TIMINGS.map((t) => <SelectItem key={t} value={t}>{t.replace("_", " ")}</SelectItem>)}</SelectContent>
            </Select>
            <Select value={String(depth)} onValueChange={(v) => setDepth(Number(v) as 0 | 1 | 2)}>
              <SelectTrigger className="w-40"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="0">depth 0 · generic</SelectItem>
                <SelectItem value="1">depth 1 · profile</SelectItem>
                <SelectItem value="2">depth 2 · chat</SelectItem>
              </SelectContent>
            </Select>
            <Button onClick={generate} disabled={loading || !twinId}>{loading ? "Generating…" : "Generate notification"}</Button>
          </CardContent>
        </Card>

        {result && (
          <Card className="border-primary/40">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">
                📱 {result.notification.title}
                <span className="ml-2 font-normal text-muted-foreground">· sends at {result.notification.sendHourLocal}:00 local · {result.mode}</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-base">{result.notification.body}</p>
              <p className="text-xs text-muted-foreground">Why: {result.notification.rationale}</p>
            </CardContent>
          </Card>
        )}
      </div>
    </main>
  );
}
```

- [ ] **Step 3: Verify manually**

Run `npm run dev`, open `/notifications`, pick a twin, choose tone/timing/depth, click **Generate notification**.
Expected: the twin's profile + chat render on the left; a notification card appears on the right with title, body, send hour, and rationale. Switching depth from 2→0 makes the body generic.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: notifications playground ui"
```

---

## Phase 4 — The reaction model (the simulation heart)

**Outcome:** `simulateReaction()` turns (twin, notification, strategy) into a believable, deterministic reaction (open / engage / reply / sentiment / churn). This is what lets 1,000 twins "respond" instantly. `compositeScore()` defines the optimization objective.

### Task 4.1: Behavioral reaction model

**Files:**
- Create: `src/lib/sim/model.ts`
- Test: `src/lib/sim/model.test.ts`

Why: an **explainable** logistic model grounded in the twin's traits + the notification's timing/relevance/tone fit. Deterministic via a seed of `(twinId, strategyId, salt)` so a whole experiment is reproducible. No LLM in this path → it scales and it's testable.

- [ ] **Step 1: Write the failing test**

Create `src/lib/sim/model.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { simulateReaction, compositeScore } from "./model";
import { peakHourFor } from "./timing";
import { makeStrategy } from "../strategies";
import { generateCohort } from "./generator";
import type { Twin, Strategy, Notification } from "../types";

function notif(twin: Twin, strategy: Strategy, sendHour: number, bodyLen = 60): Notification {
  return { twinId: twin.id, strategyId: strategy.id, title: "t", body: "x".repeat(bodyLen), rationale: "", sendHourLocal: sendHour };
}
const openRate = (rs: { opened: boolean }[]) => rs.filter((r) => r.opened).length / rs.length;

describe("simulateReaction", () => {
  const cohort = generateCohort(2000, "model");

  it("is deterministic for the same inputs + salt", () => {
    const s = makeStrategy({ tone: "warm", timingPolicy: "predicted_peak", personalizationDepth: 2 });
    const t = cohort[0];
    const n = notif(t, s, peakHourFor(t));
    expect(simulateReaction(t, n, s, "k")).toEqual(simulateReaction(t, n, s, "k"));
  });

  it("opened reactions carry an open hour; unopened do not", () => {
    const s = makeStrategy({ tone: "warm", timingPolicy: "predicted_peak", personalizationDepth: 2 });
    for (const t of cohort.slice(0, 200)) {
      const r = simulateReaction(t, notif(t, s, peakHourFor(t)), s, "k");
      if (r.opened) expect(r.openHourLocal).not.toBeNull();
      else expect(r.openHourLocal).toBeNull();
    }
  });

  it("rewards on-peak timing over off-peak", () => {
    const s = makeStrategy({ tone: "warm", timingPolicy: "predicted_peak", personalizationDepth: 1 });
    const onPeak = cohort.map((t) => simulateReaction(t, notif(t, s, peakHourFor(t)), s, "k"));
    const offPeak = cohort.map((t) => simulateReaction(t, notif(t, s, (peakHourFor(t) + 9) % 24), s, "k"));
    expect(openRate(onPeak)).toBeGreaterThan(openRate(offPeak));
  });

  it("rewards higher personalization depth (relevance)", () => {
    const deep = makeStrategy({ tone: "warm", timingPolicy: "predicted_peak", personalizationDepth: 2 });
    const flat = makeStrategy({ tone: "warm", timingPolicy: "predicted_peak", personalizationDepth: 0 });
    const a = cohort.map((t) => simulateReaction(t, notif(t, deep, peakHourFor(t)), deep, "k"));
    const b = cohort.map((t) => simulateReaction(t, notif(t, flat, peakHourFor(t)), flat, "k"));
    expect(openRate(a)).toBeGreaterThan(openRate(b));
  });
});

describe("compositeScore", () => {
  it("increases with open rate, all else equal", () => {
    const base = { openRate: 0.3, replyRate: 0.1, avgEngagementSeconds: 40, avgSentimentDelta: 0.1, avgChurnDelta: -0.2 };
    expect(compositeScore({ ...base, openRate: 0.6 })).toBeGreaterThan(compositeScore(base));
  });
  it("penalizes churn", () => {
    const base = { openRate: 0.4, replyRate: 0.1, avgEngagementSeconds: 40, avgSentimentDelta: 0.1, avgChurnDelta: -0.4 };
    expect(compositeScore(base)).toBeGreaterThan(compositeScore({ ...base, avgChurnDelta: 0.4 }));
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test:run -- src/lib/sim/model.test.ts`
Expected: FAIL — `Cannot find module './model'`.

- [ ] **Step 3: Implement**

Create `src/lib/sim/model.ts`:

```ts
import type { Twin, Notification, Strategy, Tone, EmotionalState, Reaction } from "../types";
import { seededRng, noise } from "../rng";
import { computeTimingFit } from "./timing";

const clamp = (lo: number, hi: number, x: number) => Math.max(lo, Math.min(hi, x));
const logistic = (x: number) => 1 / (1 + Math.exp(-x));

// How well each tone fits each emotional state (0..1). Hand-tuned, explainable.
const TONE_FIT: Record<Tone, Record<EmotionalState, number>> = {
  warm:     { discouraged: 0.90, hopeful: 0.80, anxious: 0.85, motivated: 0.70, neutral: 0.75, frustrated: 0.80 },
  coach:    { discouraged: 0.35, hopeful: 0.80, anxious: 0.40, motivated: 0.95, neutral: 0.70, frustrated: 0.50 },
  clinical: { discouraged: 0.60, hopeful: 0.60, anxious: 0.80, motivated: 0.60, neutral: 0.75, frustrated: 0.60 },
  playful:  { discouraged: 0.40, hopeful: 0.85, anxious: 0.35, motivated: 0.90, neutral: 0.80, frustrated: 0.40 },
};

export function simulateReaction(twin: Twin, notif: Notification, strategy: Strategy, salt: string): Reaction {
  const rng = seededRng(twin.id, strategy.id, salt);
  const t = twin.traits;

  const timingFit = computeTimingFit(notif.sendHourLocal, twin);              // 0..1
  const toneFit = TONE_FIT[strategy.tone][twin.emotionalState];               // 0..1
  const relevance = 0.3 + 0.35 * strategy.personalizationDepth;               // 0.30 / 0.65 / 1.00
  const lengthPenalty = Math.max(0, (notif.body.length - 120) / 400) * (1 - t.engagementPropensity * 0.5);

  const openLogit =
    -0.6 +
    2.2 * t.engagementPropensity +
    1.6 * t.notificationSensitivity * timingFit +
    1.0 * relevance +
    0.8 * toneFit +
    0.5 * (strategy.personalizationDepth / 2) * t.notificationSensitivity +
    0.4 * t.noveltySeeking * (strategy.tone === "playful" ? 1 : 0) -
    1.0 * lengthPenalty +
    noise(rng, 0.4);

  const opened = rng() < logistic(openLogit);

  let engagementSeconds = 0, replied = false, sentimentDelta = 0, churnDelta = 0;
  let openHourLocal: number | null = null;

  if (opened) {
    openHourLocal = (notif.sendHourLocal + Math.floor(rng() * 3)) % 24;
    engagementSeconds = Math.round((10 + 110 * t.engagementPropensity * (0.5 + 0.5 * relevance)) * (0.6 + 0.8 * rng()));
    const replyLogit = -1.4 + 1.8 * toneFit + 1.2 * relevance + 1.5 * t.engagementPropensity + noise(rng, 0.4);
    replied = rng() < logistic(replyLogit);
    sentimentDelta = clamp(-1, 1, (t.positivityBaseline - 0.5) * 1.2 + 0.5 * toneFit + 0.3 * relevance - 0.2 + noise(rng, 0.15));
    churnDelta = clamp(-1, 1, -(0.3 + 0.4 * relevance + 0.3 * toneFit) + noise(rng, 0.1)); // negative = retained
  } else {
    churnDelta = clamp(-1, 1, 0.2 * t.churnRisk + noise(rng, 0.1));
    sentimentDelta = clamp(-1, 1, -0.05 + noise(rng, 0.05));
  }

  return { twinId: twin.id, strategyId: strategy.id, opened, engagementSeconds, replied, sentimentDelta, churnDelta, openHourLocal };
}

export interface CompositeInput {
  openRate: number; replyRate: number; avgEngagementSeconds: number;
  avgSentimentDelta: number; avgChurnDelta: number;
}

/** The optimization objective, normalized ~0..1. Weights sum to 1. */
export function compositeScore(v: CompositeInput): number {
  return clamp(0, 1,
    0.45 * v.openRate +
    0.20 * v.replyRate +
    0.15 * (v.avgEngagementSeconds / 120) +
    0.10 * ((v.avgSentimentDelta + 1) / 2) +
    0.10 * ((-v.avgChurnDelta + 1) / 2), // lower churn → higher score
  );
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test:run -- src/lib/sim/model.test.ts`
Expected: PASS (all 6 cases).

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: behavioral reaction model + composite score"
```

---

## Phase 5 — The A/B experiment engine

**Outcome:** assign twins to variants, generate each notification, simulate reactions, aggregate per-variant metrics, compute a p-value, build the opens-by-hour time series, and pick a winner. Demo beat #3.

### Task 5.1: Experiment runner

**Files:**
- Create: `src/lib/sim/experiment.ts`
- Test: `src/lib/sim/experiment.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/sim/experiment.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { runExperiment } from "./experiment";
import { generateCohort } from "./generator";
import { makeStrategy, SEED_STRATEGIES } from "../strategies";
import { MockProvider } from "../llm";

const provider = new MockProvider();
const cohort = generateCohort(2000, "exp");

describe("runExperiment", () => {
  it("produces one variant per strategy, a 24-point series, and a valid p-value", async () => {
    const r = await runExperiment(cohort, SEED_STRATEGIES, provider, "salt1");
    expect(r.variants).toHaveLength(2);
    expect(r.variants.every((v) => v.n > 0)).toBe(true);
    expect(r.timeSeries).toHaveLength(24);
    expect(r.pValueOpenRate).toBeGreaterThanOrEqual(0);
    expect(r.pValueOpenRate).toBeLessThanOrEqual(1);
  });

  it("is deterministic", async () => {
    const a = await runExperiment(cohort, SEED_STRATEGIES, provider, "salt1");
    const b = await runExperiment(cohort, SEED_STRATEGIES, provider, "salt1");
    expect(a).toEqual(b);
  });

  it("picks the strictly-better strategy as a significant winner", async () => {
    const good = makeStrategy({ tone: "warm", timingPolicy: "predicted_peak", personalizationDepth: 2, label: "Good" });
    const bad = makeStrategy({ tone: "coach", timingPolicy: "fixed_morning", personalizationDepth: 0, label: "Bad" });
    // control first ⇒ bad is control, good should win
    const r = await runExperiment(cohort, [bad, good], provider, "salt2");
    expect(r.winner?.strategyId).toBe(good.id);
    expect(r.significant).toBe(true);
    expect(r.liftPct!).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test:run -- src/lib/sim/experiment.test.ts`
Expected: FAIL — `Cannot find module './experiment'`.

- [ ] **Step 3: Implement**

Create `src/lib/sim/experiment.ts`:

```ts
import type {
  Twin, Strategy, Reaction, VariantResult, ExperimentResult, TimeSeriesPoint,
} from "../types";
import type { LlmProvider } from "../llm";
import { hashSeed } from "../rng";
import { twoProportionZTest } from "../stats";
import { generateNotification } from "../notification";
import { simulateReaction, compositeScore } from "./model";

const mean = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : 0);

function aggregateVariant(strategy: Strategy, rs: Reaction[]): VariantResult {
  const n = rs.length;
  const openRate = n ? rs.filter((r) => r.opened).length / n : 0;
  const replyRate = n ? rs.filter((r) => r.replied).length / n : 0;
  const avgEngagementSeconds = mean(rs.map((r) => r.engagementSeconds));
  const avgSentimentDelta = mean(rs.map((r) => r.sentimentDelta));
  const avgChurnDelta = mean(rs.map((r) => r.churnDelta));
  return {
    strategyId: strategy.id, label: strategy.label, n,
    openRate, replyRate, avgEngagementSeconds, avgSentimentDelta, avgChurnDelta,
    compositeScore: compositeScore({ openRate, replyRate, avgEngagementSeconds, avgSentimentDelta, avgChurnDelta }),
  };
}

function buildTimeSeries(strategies: Strategy[], byStrategy: Map<string, Reaction[]>): TimeSeriesPoint[] {
  const points: TimeSeriesPoint[] = [];
  for (let h = 0; h < 24; h++) {
    const point: TimeSeriesPoint = { hour: h };
    for (const s of strategies) {
      point[s.id] = byStrategy.get(s.id)!.filter((r) => r.openHourLocal === h).length;
    }
    points.push(point);
  }
  return points;
}

export async function runExperiment(
  twins: Twin[], strategies: Strategy[], provider: LlmProvider, salt: string,
): Promise<ExperimentResult> {
  const byStrategy = new Map<string, Reaction[]>(strategies.map((s) => [s.id, []]));

  for (const twin of twins) {
    const strategy = strategies[hashSeed(twin.id, salt) % strategies.length]; // randomized assignment
    const notification = await generateNotification(twin, strategy, provider);
    byStrategy.get(strategy.id)!.push(simulateReaction(twin, notification, strategy, salt));
  }

  const variants = strategies.map((s) => aggregateVariant(s, byStrategy.get(s.id)!));
  const controlId = strategies[0].id;
  const control = variants.find((v) => v.strategyId === controlId)!;
  const winner = variants.reduce((a, b) => (b.compositeScore > a.compositeScore ? b : a));

  const wReact = byStrategy.get(winner.strategyId)!;
  const cReact = byStrategy.get(controlId)!;
  const { pValue } = twoProportionZTest(
    wReact.filter((r) => r.opened).length, wReact.length,
    cReact.filter((r) => r.opened).length, cReact.length,
  );
  const isControlWinner = winner.strategyId === controlId;
  const liftPct = isControlWinner ? 0 : control.compositeScore > 0
    ? ((winner.compositeScore - control.compositeScore) / control.compositeScore) * 100
    : null;

  return {
    experimentId: `exp_${salt}`,
    variants, winner, controlId,
    liftPct,
    pValueOpenRate: pValue,
    significant: !isControlWinner && pValue < 0.05,
    timeSeries: buildTimeSeries(strategies, byStrategy),
  };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test:run -- src/lib/sim/experiment.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: a/b experiment runner with significance + time series"
```

### Task 5.2: Experiments API route

**Files:**
- Create: `src/app/api/experiments/route.ts`

Why: runs an experiment over the persisted cohort using the **MockProvider** (so it scales to thousands instantly and is reproducible), then asks `getProvider()` for a short natural-language analysis (LLM if a key is set, else the mock's templated summary).

- [ ] **Step 1: Implement the route**

Create `src/app/api/experiments/route.ts`:

```ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, getCohort } from "@/lib/db";
import { makeStrategy } from "@/lib/strategies";
import { runExperiment } from "@/lib/sim/experiment";
import { MockProvider, getProvider } from "@/lib/llm";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const Spec = z.object({
  tone: z.enum(["warm", "coach", "clinical", "playful"]),
  timingPolicy: z.enum(["fixed_morning", "fixed_evening", "active_window", "predicted_peak"]),
  personalizationDepth: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  label: z.string().optional(),
});
const Body = z.object({ variants: z.array(Spec).min(2).max(4), salt: z.string().default("exp1") });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const cohort = getCohort(getDb());
  if (cohort.length === 0) return NextResponse.json({ error: "No cohort. Generate one first." }, { status: 400 });

  const strategies = parsed.data.variants.map((v, i) => makeStrategy({ ...v, label: v.label ?? (i === 0 ? "Control" : `Variant ${String.fromCharCode(65 + i)}`) }));
  const result = await runExperiment(cohort, strategies, new MockProvider(), parsed.data.salt);
  const analysis = await getProvider().analyzeExperiment({ result });
  return NextResponse.json({ result, analysis });
}
```

- [ ] **Step 2: Verify with curl**

With a cohort generated and `npm run dev` running:

```bash
curl -s -X POST localhost:3000/api/experiments -H 'content-type: application/json' -d '{
  "variants":[
    {"tone":"warm","timingPolicy":"fixed_morning","personalizationDepth":1},
    {"tone":"coach","timingPolicy":"predicted_peak","personalizationDepth":2}
  ]}' | python3 -c "import sys,json;d=json.load(sys.stdin);print(d['result']['winner']['label'],round(d['result']['liftPct'] or 0,1),'%',d['result']['significant'])"
```

Expected: prints the winning label, a lift %, and `True`/`False` for significance (e.g. `Variant B 30.4 % True`).

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: experiments api route"
```

### Task 5.3: Experiments UI (setup, run, results)

**Files:**
- Create: `src/components/variant-table.tsx`
- Create: `src/components/timeseries-chart.tsx`
- Create: `src/app/experiments/page.tsx`

- [ ] **Step 1: Variant table**

Create `src/components/variant-table.tsx`:

```tsx
import type { VariantResult } from "@/lib/types";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const pct = (x: number) => `${(x * 100).toFixed(1)}%`;

export function VariantTable({ variants, winnerId }: { variants: VariantResult[]; winnerId?: string }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Variant</TableHead><TableHead>n</TableHead><TableHead>Open</TableHead>
          <TableHead>Reply</TableHead><TableHead>Engage (s)</TableHead><TableHead>Sentiment</TableHead>
          <TableHead>Churn</TableHead><TableHead>Score</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {variants.map((v) => (
          <TableRow key={v.strategyId} className={cn(v.strategyId === winnerId && "bg-primary/5")}>
            <TableCell className="font-medium">
              {v.label} {v.strategyId === winnerId && <Badge className="ml-1">winner</Badge>}
            </TableCell>
            <TableCell>{v.n}</TableCell>
            <TableCell>{pct(v.openRate)}</TableCell>
            <TableCell>{pct(v.replyRate)}</TableCell>
            <TableCell>{v.avgEngagementSeconds.toFixed(0)}</TableCell>
            <TableCell>{v.avgSentimentDelta.toFixed(2)}</TableCell>
            <TableCell>{v.avgChurnDelta.toFixed(2)}</TableCell>
            <TableCell className="font-semibold tabular-nums">{v.compositeScore.toFixed(3)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
```

- [ ] **Step 2: Time-series chart**

Create `src/components/timeseries-chart.tsx`:

```tsx
"use client";
import { Line, LineChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Legend } from "recharts";
import type { TimeSeriesPoint, VariantResult } from "@/lib/types";

const COLORS = ["hsl(var(--primary))", "#e8590c", "#2f9e44", "#9c36b5"];

export function TimeSeriesChart({ data, variants }: { data: TimeSeriesPoint[]; variants: VariantResult[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -16 }}>
        <XAxis dataKey="hour" tick={{ fontSize: 11 }} tickFormatter={(h) => `${h}:00`} />
        <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
        <Tooltip labelFormatter={(h) => `${h}:00 local`} />
        <Legend />
        {variants.map((v, i) => (
          <Line key={v.strategyId} type="monotone" dataKey={v.strategyId} name={v.label}
            stroke={COLORS[i % COLORS.length]} strokeWidth={2} dot={false} />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}
```

- [ ] **Step 3: Experiments page**

Create `src/app/experiments/page.tsx`:

```tsx
"use client";
import { useState } from "react";
import type { ExperimentResult } from "@/lib/types";
import { VariantTable } from "@/components/variant-table";
import { TimeSeriesChart } from "@/components/timeseries-chart";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const TONES = ["warm", "coach", "clinical", "playful"] as const;
const TIMINGS = ["fixed_morning", "fixed_evening", "active_window", "predicted_peak"] as const;
type Spec = { tone: string; timingPolicy: string; personalizationDepth: 0 | 1 | 2 };

function VariantEditor({ title, spec, onChange }: { title: string; spec: Spec; onChange: (s: Spec) => void }) {
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm">{title}</CardTitle></CardHeader>
      <CardContent className="flex flex-wrap gap-2">
        <Select value={spec.tone} onValueChange={(v) => onChange({ ...spec, tone: v })}>
          <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
          <SelectContent>{TONES.map((t) => <SelectItem key={t} value={t}>{t}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={spec.timingPolicy} onValueChange={(v) => onChange({ ...spec, timingPolicy: v })}>
          <SelectTrigger className="w-44"><SelectValue /></SelectTrigger>
          <SelectContent>{TIMINGS.map((t) => <SelectItem key={t} value={t}>{t.replace("_", " ")}</SelectItem>)}</SelectContent>
        </Select>
        <Select value={String(spec.personalizationDepth)} onValueChange={(v) => onChange({ ...spec, personalizationDepth: Number(v) as 0 | 1 | 2 })}>
          <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="0">depth 0</SelectItem><SelectItem value="1">depth 1</SelectItem><SelectItem value="2">depth 2</SelectItem>
          </SelectContent>
        </Select>
      </CardContent>
    </Card>
  );
}

export default function ExperimentsPage() {
  const [a, setA] = useState<Spec>({ tone: "warm", timingPolicy: "fixed_morning", personalizationDepth: 1 });
  const [b, setB] = useState<Spec>({ tone: "coach", timingPolicy: "predicted_peak", personalizationDepth: 2 });
  const [result, setResult] = useState<ExperimentResult | null>(null);
  const [analysis, setAnalysis] = useState("");
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true);
    const r = await fetch("/api/experiments", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ variants: [a, b] }),
    });
    const j = await r.json();
    setResult(j.result); setAnalysis(j.analysis ?? "");
    setLoading(false);
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="grid gap-3 md:grid-cols-2">
        <VariantEditor title="Control (A)" spec={a} onChange={setA} />
        <VariantEditor title="Variant (B)" spec={b} onChange={setB} />
      </div>
      <Button onClick={run} disabled={loading}>{loading ? "Simulating…" : "Run A/B on the cohort"}</Button>

      {result && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard label="Winner" value={result.winner?.label ?? "—"} />
            <StatCard label="Lift vs control" value={`${(result.liftPct ?? 0).toFixed(1)}%`} />
            <StatCard label="p-value (open)" value={(result.pValueOpenRate ?? 1).toFixed(4)} hint={result.significant ? "significant" : "not significant"} />
            <StatCard label="Cohort tested" value={result.variants.reduce((s, v) => s + v.n, 0)} />
          </div>
          <Card>
            <CardHeader className="pb-2"><CardTitle className="text-sm">Opens by hour (local)</CardTitle></CardHeader>
            <CardContent><TimeSeriesChart data={result.timeSeries} variants={result.variants} /></CardContent>
          </Card>
          <Card><CardContent className="pt-6"><VariantTable variants={result.variants} winnerId={result.winner?.strategyId} /></CardContent></Card>
          {analysis && <Card><CardContent className="pt-6 text-sm">{analysis}</CardContent></Card>}
        </div>
      )}
    </main>
  );
}
```

- [ ] **Step 4: Verify manually**

Run `npm run dev`, open `/experiments`, keep the defaults, click **Run A/B on the cohort**.
Expected: four stat cards (winner, lift, p-value, n), an opens-by-hour line chart with two lines, a per-variant metrics table with the winner row highlighted, and a one-paragraph analysis. The whole run resolves in well under a second.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: experiments ui (setup, run, results, time series)"
```

---

## Phase 6 — The feedback loop (optimizer + campaign + overnight)

**Outcome:** each experiment's result breeds the next generation of strategies; a campaign runs generation after generation; an improvement curve climbs. This is the closed loop MiroFish doesn't have. Demo beat #4.

### Task 6.1: Evolutionary optimizer

**Files:**
- Create: `src/lib/optimizer.ts`
- Test: `src/lib/optimizer.test.ts`

Why: given the last generation's strategies + their scores, propose the next generation — carry the champion, mutate it, cross the top two, and add one random explorer. Deterministic.

- [ ] **Step 1: Write the failing test**

Create `src/lib/optimizer.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { proposeNextGeneration } from "./optimizer";
import { SEED_STRATEGIES } from "./strategies";
import type { VariantResult } from "./types";

const results: VariantResult[] = [
  { strategyId: SEED_STRATEGIES[0].id, label: "Control", n: 100, openRate: 0.3, replyRate: 0.1, avgEngagementSeconds: 40, avgSentimentDelta: 0.1, avgChurnDelta: -0.2, compositeScore: 0.40 },
  { strategyId: SEED_STRATEGIES[1].id, label: "Variant B", n: 100, openRate: 0.5, replyRate: 0.2, avgEngagementSeconds: 70, avgSentimentDelta: 0.2, avgChurnDelta: -0.3, compositeScore: 0.60 },
];

describe("proposeNextGeneration", () => {
  it("returns ≥2 strategies, all tagged with the new generation", () => {
    const next = proposeNextGeneration(SEED_STRATEGIES, results, 1, "s");
    expect(next.length).toBeGreaterThanOrEqual(2);
    expect(next.every((s) => s.generation === 1)).toBe(true);
  });
  it("carries the higher-scoring parent's genome forward as the Champion", () => {
    const next = proposeNextGeneration(SEED_STRATEGIES, results, 1, "s");
    const champ = next.find((s) => s.label === "Champion")!;
    const best = SEED_STRATEGIES[1];
    expect(champ.tone).toBe(best.tone);
    expect(champ.timingPolicy).toBe(best.timingPolicy);
    expect(champ.personalizationDepth).toBe(best.personalizationDepth);
  });
  it("produces unique strategy ids", () => {
    const next = proposeNextGeneration(SEED_STRATEGIES, results, 1, "s");
    expect(new Set(next.map((s) => s.id)).size).toBe(next.length);
  });
  it("is deterministic", () => {
    expect(proposeNextGeneration(SEED_STRATEGIES, results, 1, "s"))
      .toEqual(proposeNextGeneration(SEED_STRATEGIES, results, 1, "s"));
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test:run -- src/lib/optimizer.test.ts`
Expected: FAIL — `Cannot find module './optimizer'`.

- [ ] **Step 3: Implement**

Create `src/lib/optimizer.ts`:

```ts
import type { Strategy, VariantResult, Tone, TimingPolicy } from "./types";
import { makeStrategy, type StrategySpec } from "./strategies";
import { seededRng, pick } from "./rng";

const TONES: Tone[] = ["warm", "coach", "clinical", "playful"];
const TIMINGS: TimingPolicy[] = ["fixed_morning", "fixed_evening", "active_window", "predicted_peak"];
const DEPTHS: (0 | 1 | 2)[] = [0, 1, 2];

function genomeOf(s: Strategy): Pick<StrategySpec, "tone" | "timingPolicy" | "personalizationDepth" | "maxLength"> {
  return { tone: s.tone, timingPolicy: s.timingPolicy, personalizationDepth: s.personalizationDepth, maxLength: s.maxLength };
}

function mutate(s: Strategy, rng: () => number, generation: number, label: string): Strategy {
  const g = genomeOf(s);
  const gene = Math.floor(rng() * 3);
  if (gene === 0) { let v = pick(rng, TONES); while (v === g.tone) v = pick(rng, TONES); g.tone = v; }
  else if (gene === 1) { let v = pick(rng, TIMINGS); while (v === g.timingPolicy) v = pick(rng, TIMINGS); g.timingPolicy = v; }
  else { let v = pick(rng, DEPTHS); while (v === g.personalizationDepth) v = pick(rng, DEPTHS); g.personalizationDepth = v; }
  return makeStrategy({ ...g, generation, parentId: s.id, label });
}

function crossover(a: Strategy, b: Strategy, rng: () => number, generation: number): Strategy {
  return makeStrategy({
    tone: rng() < 0.5 ? a.tone : b.tone,
    timingPolicy: rng() < 0.5 ? a.timingPolicy : b.timingPolicy,
    personalizationDepth: rng() < 0.5 ? a.personalizationDepth : b.personalizationDepth,
    maxLength: a.maxLength,
    generation, parentId: a.id, label: "Crossover",
  });
}

export function proposeNextGeneration(
  parents: Strategy[], results: VariantResult[], generation: number, salt: string,
): Strategy[] {
  const score = new Map(results.map((r) => [r.strategyId, r.compositeScore]));
  const ranked = [...parents].sort((a, b) => (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0));
  const rng = seededRng(salt, generation);
  const elite = ranked[0];

  const candidates: Strategy[] = [
    makeStrategy({ ...genomeOf(elite), generation, parentId: elite.id, label: "Champion" }),
    mutate(elite, rng, generation, "Mutant"),
  ];
  if (ranked.length >= 2) candidates.push(crossover(ranked[0], ranked[1], rng, generation));
  candidates.push(makeStrategy({
    tone: pick(rng, TONES), timingPolicy: pick(rng, TIMINGS), personalizationDepth: pick(rng, DEPTHS),
    generation, label: "Explorer",
  }));

  const seen = new Set<string>();
  const out: Strategy[] = [];
  for (const c of candidates) if (!seen.has(c.id)) { seen.add(c.id); out.push(c); }
  while (out.length < 2) {
    const e = makeStrategy({ tone: pick(rng, TONES), timingPolicy: pick(rng, TIMINGS), personalizationDepth: pick(rng, DEPTHS), generation, label: "Explorer" });
    if (!seen.has(e.id)) { seen.add(e.id); out.push(e); }
  }
  return out;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test:run -- src/lib/optimizer.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: evolutionary strategy optimizer"
```

### Task 6.2: Campaign runner (one feedback-loop step)

**Files:**
- Create: `src/lib/sim/campaign.ts`
- Test: `src/lib/sim/campaign.test.ts`

- [ ] **Step 1: Write the failing test**

Create `src/lib/sim/campaign.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { newCampaign, runGeneration } from "./campaign";
import { generateCohort } from "./generator";
import { SEED_STRATEGIES } from "../strategies";
import { MockProvider } from "../llm";

describe("campaign", () => {
  it("starts at generation 0 with the seed strategies", () => {
    const c = newCampaign("c1", SEED_STRATEGIES);
    expect(c.generation).toBe(0);
    expect(c.strategies).toHaveLength(2);
    expect(c.history).toHaveLength(0);
  });

  it("advances a generation and records an outcome", async () => {
    const cohort = generateCohort(1000, "camp");
    const out = await runGeneration(newCampaign("c1", SEED_STRATEGIES), cohort, new MockProvider(), "s");
    expect(out.state.generation).toBe(1);
    expect(out.state.history).toHaveLength(1);
    expect(out.outcome.bestScore).toBeGreaterThan(0);
  });

  it("improves (or holds) the best score across generations", async () => {
    const cohort = generateCohort(1500, "camp2");
    const provider = new MockProvider();
    let state = newCampaign("c1", SEED_STRATEGIES);
    const scores: number[] = [];
    for (let i = 0; i < 6; i++) {
      const out = await runGeneration(state, cohort, provider, "s");
      state = out.state;
      scores.push(out.outcome.bestScore);
    }
    expect(Math.max(...scores.slice(3))).toBeGreaterThanOrEqual(scores[0]);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test:run -- src/lib/sim/campaign.test.ts`
Expected: FAIL — `Cannot find module './campaign'`.

- [ ] **Step 3: Implement**

Create `src/lib/sim/campaign.ts`:

```ts
import type { Twin, Strategy, CampaignState, GenerationOutcome } from "../types";
import type { LlmProvider } from "../llm";
import { runExperiment } from "./experiment";
import { proposeNextGeneration } from "../optimizer";

export function newCampaign(id: string, seeds: Strategy[]): CampaignState {
  return { id, generation: 0, strategies: seeds, history: [], running: false };
}

export async function runGeneration(
  state: CampaignState, cohort: Twin[], provider: LlmProvider, salt: string,
): Promise<{ state: CampaignState; outcome: GenerationOutcome }> {
  const experiment = await runExperiment(cohort, state.strategies, provider, `${salt}_g${state.generation}`);
  const best = experiment.winner!;
  const outcome: GenerationOutcome = {
    generation: state.generation,
    bestStrategyId: best.strategyId,
    bestLabel: best.label,
    bestScore: best.compositeScore,
    experiment,
  };
  const nextStrategies = proposeNextGeneration(state.strategies, experiment.variants, state.generation + 1, salt);
  const next: CampaignState = {
    ...state,
    generation: state.generation + 1,
    strategies: nextStrategies,
    history: [...state.history, outcome],
  };
  return { state: next, outcome };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test:run -- src/lib/sim/campaign.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: campaign runner (one feedback-loop generation)"
```

### Task 6.3: Campaign API route

**Files:**
- Create: `src/app/api/campaign/route.ts`

- [ ] **Step 1: Implement the route**

Create `src/app/api/campaign/route.ts`:

```ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, getCohort, kvGet, kvSet } from "@/lib/db";
import { newCampaign, runGeneration } from "@/lib/sim/campaign";
import { SEED_STRATEGIES } from "@/lib/strategies";
import { MockProvider } from "@/lib/llm";
import type { CampaignState } from "@/lib/types";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  return NextResponse.json({ state: kvGet<CampaignState>(getDb(), "campaign") });
}

const Body = z.object({ action: z.enum(["start", "tick"]) });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const db = getDb();

  if (parsed.data.action === "start") {
    const state = newCampaign("c1", SEED_STRATEGIES);
    kvSet(db, "campaign", state);
    return NextResponse.json({ state });
  }

  // tick
  const cohort = getCohort(db);
  if (cohort.length === 0) return NextResponse.json({ error: "No cohort. Generate one first." }, { status: 400 });
  const current = kvGet<CampaignState>(db, "campaign") ?? newCampaign("c1", SEED_STRATEGIES);
  const { state, outcome } = await runGeneration(current, cohort, new MockProvider(), "campaign");
  kvSet(db, "campaign", state);
  return NextResponse.json({ state, outcome });
}
```

- [ ] **Step 2: Verify with curl**

With a cohort generated and `npm run dev` running:

```bash
curl -s -X POST localhost:3000/api/campaign -H 'content-type: application/json' -d '{"action":"start"}' >/dev/null
for i in 1 2 3 4 5; do
  curl -s -X POST localhost:3000/api/campaign -H 'content-type: application/json' -d '{"action":"tick"}' \
    | python3 -c "import sys,json;o=json.load(sys.stdin)['outcome'];print('gen',o['generation'],o['bestLabel'],round(o['bestScore'],3))"
done
```

Expected: five lines, generations 0–4, with `bestScore` trending upward (e.g. `gen 0 Variant B 0.41` … `gen 4 Champion 0.52`).

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: campaign api route (start + tick)"
```

### Task 6.4: Campaign UI (improvement curve + auto-run)

**Files:**
- Create: `src/components/improvement-chart.tsx`
- Create: `src/app/campaign/page.tsx`

- [ ] **Step 1: Improvement chart**

Create `src/components/improvement-chart.tsx`:

```tsx
"use client";
import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from "recharts";
import type { GenerationOutcome } from "@/lib/types";

export function ImprovementChart({ history }: { history: GenerationOutcome[] }) {
  // running best (monotonic), so the "compounding" line never dips
  let best = 0;
  const data = history.map((h) => {
    best = Math.max(best, h.bestScore);
    return { generation: h.generation, best: Number(best.toFixed(4)), score: Number(h.bestScore.toFixed(4)) };
  });
  return (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -16 }}>
        <XAxis dataKey="generation" tick={{ fontSize: 11 }} />
        <YAxis tick={{ fontSize: 11 }} domain={[0, 1]} />
        <Tooltip />
        <Area type="monotone" dataKey="best" stroke="hsl(var(--primary))" fill="hsl(var(--primary))" fillOpacity={0.15} strokeWidth={2} />
      </AreaChart>
    </ResponsiveContainer>
  );
}
```

- [ ] **Step 2: Campaign page**

Create `src/app/campaign/page.tsx`:

```tsx
"use client";
import { useEffect, useRef, useState } from "react";
import type { CampaignState } from "@/lib/types";
import { ImprovementChart } from "@/components/improvement-chart";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default function CampaignPage() {
  const [state, setState] = useState<CampaignState | null>(null);
  const [auto, setAuto] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { fetch("/api/campaign").then((r) => r.json()).then((j) => setState(j.state)); }, []);

  async function post(action: "start" | "tick") {
    const r = await fetch("/api/campaign", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) });
    const j = await r.json();
    if (j.state) setState(j.state);
    return j.state as CampaignState | undefined;
  }

  // "overnight" auto-run: tick every 1.2s until toggled off or 60 generations
  useEffect(() => {
    if (!auto) { if (timer.current) clearTimeout(timer.current); return; }
    let cancelled = false;
    const loop = async () => {
      const s = await post("tick");
      if (cancelled || !s || s.generation >= 60) { setAuto(false); return; }
      timer.current = setTimeout(loop, 1200);
    };
    loop();
    return () => { cancelled = true; if (timer.current) clearTimeout(timer.current); };
  }, [auto]);

  const best = state?.history.reduce((m, h) => Math.max(m, h.bestScore), 0) ?? 0;
  const firstBest = state?.history[0]?.bestScore ?? 0;
  const lift = firstBest > 0 ? ((best - firstBest) / firstBest) * 100 : 0;

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={() => post("start")} variant="outline">Reset campaign</Button>
        <Button onClick={() => post("tick")} disabled={auto}>Run one generation</Button>
        <Button onClick={() => setAuto((a) => !a)} variant={auto ? "destructive" : "default"}>
          {auto ? "Stop overnight run" : "Run overnight (auto)"}
        </Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Generation" value={state?.generation ?? 0} />
        <StatCard label="Best score" value={best.toFixed(3)} />
        <StatCard label="Compounded lift" value={`${lift.toFixed(1)}%`} hint="vs first generation" />
        <StatCard label="Population" value={state?.strategies.length ?? 0} />
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Best composite score by generation</CardTitle></CardHeader>
        <CardContent>{state && <ImprovementChart history={state.history} />}</CardContent>
      </Card>

      <Card>
        <CardContent className="pt-6">
          <Table>
            <TableHeader><TableRow><TableHead>Gen</TableHead><TableHead>Champion</TableHead><TableHead>Best score</TableHead></TableRow></TableHeader>
            <TableBody>
              {[...(state?.history ?? [])].reverse().map((h) => (
                <TableRow key={h.generation}>
                  <TableCell>{h.generation}</TableCell>
                  <TableCell className="font-medium">{h.bestLabel}</TableCell>
                  <TableCell className="tabular-nums">{h.bestScore.toFixed(3)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </main>
  );
}
```

- [ ] **Step 3: Verify manually**

Run `npm run dev`, open `/campaign`, click **Reset campaign**, then **Run overnight (auto)**.
Expected: every ~1.2s a new generation appears, the improvement area chart climbs and plateaus, the "Compounded lift" stat rises, and the generations table grows. Clicking **Stop** halts it.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: campaign ui (improvement curve + overnight auto-run)"
```

### Task 6.5: Headless overnight script

**Files:**
- Create: `scripts/run-campaign.ts`

Why: a genuinely long-running, no-browser version (the literal "leave it running overnight"). Persists to the same SQLite file the UI reads.

- [ ] **Step 1: Implement the script**

Create `scripts/run-campaign.ts`:

```ts
import { getDb, getCohort, saveCohort, kvGet, kvSet } from "../src/lib/db";
import { generateCohort } from "../src/lib/sim/generator";
import { newCampaign, runGeneration } from "../src/lib/sim/campaign";
import { SEED_STRATEGIES } from "../src/lib/strategies";
import { MockProvider } from "../src/lib/llm";
import type { CampaignState } from "../src/lib/types";

async function main() {
  const generations = Number(process.env.GENERATIONS ?? 50);
  const db = getDb();
  if (getCohort(db).length === 0) {
    saveCohort(db, generateCohort(Number(process.env.COHORT ?? 1000), "overnight"));
    console.log("seeded cohort");
  }
  let state = kvGet<CampaignState>(db, "campaign") ?? newCampaign("overnight", SEED_STRATEGIES);
  const provider = new MockProvider();
  for (let i = 0; i < generations; i++) {
    const { state: next, outcome } = await runGeneration(state, getCohort(db), provider, "campaign");
    state = next;
    kvSet(db, "campaign", state);
    console.log(`gen ${outcome.generation}: ${outcome.bestLabel} score=${outcome.bestScore.toFixed(3)}`);
  }
}
main();
```

- [ ] **Step 2: Verify**

Run: `GENERATIONS=20 npm run campaign`
Expected: 20 lines logged, `score=` trending up then plateauing. Re-open `/campaign` in the browser → the chart reflects the persisted generations.

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: headless overnight campaign script"
```

---

## Phase 7 — Sim-vs-real calibration

**Outcome:** show that the simulator is *trustworthy* — and gets more so. We model a hidden "reality" (a biased+noisy version of the sim), sample it like real-user tests, learn a calibration factor, and watch the prediction gap shrink as samples accumulate. Demo beat #5.

### Task 7.1: Calibration math

**Files:**
- Create: `src/lib/sim/calibration.ts`
- Test: `src/lib/sim/calibration.test.ts`

Why: reality ≠ sim (sim is slightly optimistic). Each "real test" gives a noisy estimate of the true rate; averaging more of them (LLN) plus a learned scalar factor drives the calibrated prediction toward truth. The shrinking gap is the whole point of the panel.

- [ ] **Step 1: Write the failing test**

Create `src/lib/sim/calibration.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { trueRateFor, drawRealSample, fitCalibration } from "./calibration";

const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

describe("calibration", () => {
  it("trueRateFor stays in [0,1] and is monotonic in the sim value", () => {
    expect(trueRateFor(0)).toBeGreaterThanOrEqual(0);
    expect(trueRateFor(1)).toBeLessThanOrEqual(1);
    expect(trueRateFor(0.6)).toBeGreaterThan(trueRateFor(0.3));
  });

  it("drawRealSample is deterministic and a valid rate", () => {
    expect(drawRealSample(0.5, 40, "x")).toBe(drawRealSample(0.5, 40, "x"));
    const v = drawRealSample(0.5, 40, "x");
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThanOrEqual(1);
  });

  it("the calibrated gap shrinks as real samples accumulate", () => {
    const sim = 0.5;
    const reals = Array.from({ length: 60 }, (_, i) => drawRealSample(sim, 40, `s${i}`));
    const state = fitCalibration(sim, reals);
    expect(state.samples).toBe(60);
    const firstGap = state.gapHistory[0].gap;
    const lastGaps = mean(state.gapHistory.slice(-10).map((g) => g.gap));
    expect(lastGaps).toBeLessThanOrEqual(firstGap);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `npm run test:run -- src/lib/sim/calibration.test.ts`
Expected: FAIL — `Cannot find module './calibration'`.

- [ ] **Step 3: Implement**

Create `src/lib/sim/calibration.ts`:

```ts
import type { CalibrationState } from "../types";
import { seededRng } from "../rng";

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

// The hidden "reality" the sim approximates: slightly lower than sim (optimism bias) + floor.
const BIAS = 0.85;
const FLOOR = 0.02;

export function trueRateFor(simValue: number): number {
  return clamp01(simValue * BIAS + FLOOR);
}

/** A "real-user test" of n users: a noisy estimate of the true rate. */
export function drawRealSample(simValue: number, n: number, salt: string): number {
  const rng = seededRng(salt);
  const p = trueRateFor(simValue);
  let hits = 0;
  for (let i = 0; i < n; i++) if (rng() < p) hits++;
  return hits / n;
}

/**
 * Learn a scalar correction from accumulated real samples and report the gap
 * between the calibrated prediction and the (hidden) true rate at each step.
 * gap = |simValue * factor − trueRate| = |meanReal − trueRate| → 0 by LLN.
 */
export function fitCalibration(simValue: number, reals: number[]): CalibrationState {
  const gapHistory: { samples: number; gap: number }[] = [];
  let factor = 1;
  for (let i = 0; i < reals.length; i++) {
    const meanReal = mean(reals.slice(0, i + 1));
    factor = simValue > 0 ? meanReal / simValue : 1;
    gapHistory.push({ samples: i + 1, gap: Math.abs(simValue * factor - trueRateFor(simValue)) });
  }
  return { samples: reals.length, calibrationFactor: factor, gapHistory };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `npm run test:run -- src/lib/sim/calibration.test.ts`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add -A && git commit -m "feat: sim-vs-real calibration math"
```

### Task 7.2: Calibration API route

**Files:**
- Create: `src/app/api/calibration/route.ts`

Why: caches a `simValue` (the champion strategy's open rate on the cohort), then on each call adds one "real test batch" and recomputes the calibration.

- [ ] **Step 1: Implement the route**

Create `src/app/api/calibration/route.ts`:

```ts
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb, getCohort, kvGet, kvSet } from "@/lib/db";
import { runExperiment } from "@/lib/sim/experiment";
import { SEED_STRATEGIES } from "@/lib/strategies";
import { MockProvider } from "@/lib/llm";
import { drawRealSample, fitCalibration, trueRateFor } from "@/lib/sim/calibration";

export const dynamic = "force-dynamic";

async function ensureSimValue(): Promise<number> {
  const db = getDb();
  const cached = kvGet<number>(db, "calibration_sim");
  if (cached !== null) return cached;
  const cohort = getCohort(db);
  // open rate of Variant B over the cohort = the quantity we want to calibrate
  const result = await runExperiment(cohort, [SEED_STRATEGIES[1], SEED_STRATEGIES[0]], new MockProvider(), "calib");
  const sim = result.variants.find((v) => v.strategyId === SEED_STRATEGIES[1].id)!.openRate;
  kvSet(db, "calibration_sim", sim);
  return sim;
}

function payload(sim: number, reals: number[]) {
  const state = fitCalibration(sim, reals);
  return {
    state,
    simValue: sim,
    calibratedValue: sim * state.calibrationFactor,
    realMean: reals.length ? reals.reduce((s, x) => s + x, 0) / reals.length : 0,
    trueRate: trueRateFor(sim),
    uncalibratedGap: Math.abs(sim - trueRateFor(sim)),
  };
}

export async function GET() {
  const db = getDb();
  const sim = kvGet<number>(db, "calibration_sim");
  const reals = kvGet<number[]>(db, "calibration_reals") ?? [];
  if (sim === null) return NextResponse.json({ state: { samples: 0, calibrationFactor: 1, gapHistory: [] }, simValue: null });
  return NextResponse.json(payload(sim, reals));
}

const Body = z.object({ action: z.enum(["sample", "reset"]) });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const db = getDb();
  if (getCohort(db).length === 0) return NextResponse.json({ error: "No cohort. Generate one first." }, { status: 400 });

  if (parsed.data.action === "reset") {
    kvSet(db, "calibration_reals", []);
    kvSet(db, "calibration_sim", null);
    return NextResponse.json({ ok: true });
  }

  const sim = await ensureSimValue();
  const reals = kvGet<number[]>(db, "calibration_reals") ?? [];
  reals.push(drawRealSample(sim, 40, `real_${reals.length}`)); // each batch = 40 "real" users
  kvSet(db, "calibration_reals", reals);
  return NextResponse.json(payload(sim, reals));
}
```

- [ ] **Step 2: Verify with curl**

```bash
curl -s -X POST localhost:3000/api/calibration -H 'content-type: application/json' -d '{"action":"reset"}' >/dev/null
for i in $(seq 1 8); do
  curl -s -X POST localhost:3000/api/calibration -H 'content-type: application/json' -d '{"action":"sample"}' \
    | python3 -c "import sys,json;d=json.load(sys.stdin);print('n=',d['state']['samples'],'gap=',round(d['state']['gapHistory'][-1]['gap'],4),'factor=',round(d['state']['calibrationFactor'],3))"
done
```

Expected: eight lines; `gap=` generally decreasing toward ~0, `factor=` settling near 0.85.

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: calibration api route"
```

### Task 7.3: Calibration UI

**Files:**
- Create: `src/app/calibration/page.tsx`

- [ ] **Step 1: Implement the page**

Create `src/app/calibration/page.tsx`:

```tsx
"use client";
import { useEffect, useState } from "react";
import type { CalibrationState } from "@/lib/types";
import { StatCard } from "@/components/stat-card";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Line, LineChart, ResponsiveContainer, XAxis, YAxis, Tooltip, Legend, ReferenceLine } from "recharts";

interface Payload {
  state: CalibrationState; simValue: number | null; calibratedValue?: number;
  realMean?: number; trueRate?: number; uncalibratedGap?: number;
}

export default function CalibrationPage() {
  const [p, setP] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(false);

  const load = () => fetch("/api/calibration").then((r) => r.json()).then(setP);
  useEffect(() => { load(); }, []);

  async function post(action: "sample" | "reset") {
    setLoading(true);
    await fetch("/api/calibration", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) });
    await load();
    setLoading(false);
  }

  const data = (p?.state.gapHistory ?? []).map((g) => ({
    samples: g.samples, calibrated: Number(g.gap.toFixed(4)), uncalibrated: Number((p?.uncalibratedGap ?? 0).toFixed(4)),
  }));

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <p className="text-sm text-muted-foreground">
        Each batch runs a small "real-user" test (40 users). The lab learns a correction factor and its
        prediction gap shrinks — the simulator earns trust as real data compounds.
      </p>
      <div className="flex gap-2">
        <Button onClick={() => post("sample")} disabled={loading}>Run a real-user test batch (+40)</Button>
        <Button onClick={() => post("reset")} variant="outline" disabled={loading}>Reset</Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Sim prediction" value={p?.simValue != null ? `${(p.simValue * 100).toFixed(1)}%` : "—"} />
        <StatCard label="Learned factor" value={p?.state.calibrationFactor.toFixed(3) ?? "1.000"} />
        <StatCard label="Calibrated" value={p?.calibratedValue != null ? `${(p.calibratedValue * 100).toFixed(1)}%` : "—"} />
        <StatCard label="Real (so far)" value={p?.realMean != null ? `${(p.realMean * 100).toFixed(1)}%` : "—"} hint={`${p?.state.samples ?? 0} batches`} />
      </div>

      <Card>
        <CardHeader className="pb-2"><CardTitle className="text-sm">Prediction gap vs real (lower is better)</CardTitle></CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={260}>
            <LineChart data={data} margin={{ top: 8, right: 12, bottom: 4, left: -16 }}>
              <XAxis dataKey="samples" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip /><Legend />
              <Line type="monotone" dataKey="uncalibrated" name="Uncalibrated gap" stroke="#e8590c" strokeDasharray="4 4" dot={false} />
              <Line type="monotone" dataKey="calibrated" name="Calibrated gap" stroke="hsl(var(--primary))" strokeWidth={2} dot={false} />
              <ReferenceLine y={0} stroke="#aaa" />
            </LineChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </main>
  );
}
```

- [ ] **Step 2: Verify manually**

Run `npm run dev`, open `/calibration`, click **Run a real-user test batch** ~10 times.
Expected: the four stat cards update; the calibrated-gap line trends toward 0 while the uncalibrated reference stays flat; the learned factor settles near 0.85.

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: calibration ui (shrinking sim-vs-real gap)"
```

---

## Phase 8 — Demo polish: config, landing narrative, seed, docs

**Outcome:** the app boots cleanly, opens on a story judges immediately grasp, seeds in one command, and ships with a runbook + talk track. Demo beat #6 (the closing loop).

### Task 8.1: Configure Next for the native SQLite module

**Files:**
- Modify: `next.config.ts`

Why: `better-sqlite3` is a native addon; without this, webpack tries to bundle it and the server route crashes at runtime.

- [ ] **Step 1: Edit the config**

Replace the contents of `next.config.ts` with:

```ts
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the native sqlite binary external to the server bundle.
  serverExternalPackages: ["better-sqlite3"],
};

export default nextConfig;
```

- [ ] **Step 2: Verify**

Run: `npm run dev`, then `curl -s -X POST localhost:3000/api/cohort -d '{"size":50,"seed":"cfg"}' -H 'content-type: application/json'`.
Expected: `{"count":50,...}` with no native-module error in the server logs.

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "chore: keep better-sqlite3 external to the server bundle"
```

### Task 8.2: Loop diagram component

**Files:**
- Create: `src/components/loop-diagram.tsx`

- [ ] **Step 1: Implement**

Create `src/components/loop-diagram.tsx`:

```tsx
import { ArrowRight, RotateCw } from "lucide-react";

const STEPS = [
  { k: "Real signal", d: "chatbot profiles" },
  { k: "Digital twins", d: "infused granular data" },
  { k: "Simulate", d: "1,000 reactions, instant" },
  { k: "A/B + optimize", d: "evolve the winner" },
  { k: "Calibrate", d: "shrink sim↔real gap" },
];

export function LoopDiagram() {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-muted/30 p-4">
      {STEPS.map((s, i) => (
        <div key={s.k} className="flex items-center gap-2">
          <div className="rounded-md border bg-background px-3 py-2">
            <div className="text-sm font-medium">{s.k}</div>
            <div className="text-xs text-muted-foreground">{s.d}</div>
          </div>
          {i < STEPS.length - 1 && <ArrowRight className="h-4 w-4 text-muted-foreground" />}
        </div>
      ))}
      <div className="ml-1 flex items-center gap-1 text-xs text-primary">
        <RotateCw className="h-4 w-4" /> loops continuously
      </div>
    </div>
  );
}
```

- [ ] **Step 2: Commit**

```bash
git add -A && git commit -m "feat: loop diagram component"
```

### Task 8.3: Landing page

**Files:**
- Modify: `src/app/page.tsx` (replace the create-next-app default)
- Modify: `src/app/layout.tsx` (title metadata)

- [ ] **Step 1: Replace the landing page**

Replace the contents of `src/app/page.tsx` with:

```tsx
"use client";
import { useState } from "react";
import Link from "next/link";
import { LoopDiagram } from "@/components/loop-diagram";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

const BEATS = [
  { href: "/cohort", title: "1 · Cohort", body: "1,000 synthetic users with granular, chatbot-style profiles." },
  { href: "/notifications", title: "2 · Notifications", body: "Personalized copy + send-time generated per user." },
  { href: "/experiments", title: "3 · A/B in seconds", body: "Test strategies on the whole cohort with real stats." },
  { href: "/campaign", title: "4 · Self-improving", body: "The optimizer evolves the winner, overnight." },
  { href: "/calibration", title: "5 · Trustworthy", body: "Calibrate against 'real' tests; the gap shrinks." },
];

export default function Home() {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function generate() {
    setBusy(true);
    await fetch("/api/cohort", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ size: 1000, seed: "demo" }) });
    setBusy(false); setDone(true);
  }

  return (
    <main className="mx-auto max-w-5xl space-y-8 p-8">
      <header className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight">Digital Twin Notification Lab</h1>
        <p className="max-w-2xl text-muted-foreground">
          Turn granular user data into thousands of LLM-infused digital twins, generate personalized
          wellness notifications, and A/B-test strategies against the twins in accelerated time — with a
          self-improving loop and sim-vs-real calibration. Decisions that take days of live testing resolve in seconds.
        </p>
        <LoopDiagram />
        <div className="flex items-center gap-3 pt-1">
          <Button onClick={generate} disabled={busy}>{busy ? "Generating…" : "Generate 1,000 twins"}</Button>
          {done && <Link className="text-sm text-primary underline" href="/cohort">View the cohort →</Link>}
        </div>
      </header>

      <section className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {BEATS.map((b) => (
          <Link key={b.href} href={b.href}>
            <Card className="h-full transition-colors hover:border-primary/50">
              <CardHeader className="pb-2"><CardTitle className="text-base">{b.title}</CardTitle></CardHeader>
              <CardContent className="text-sm text-muted-foreground">{b.body}</CardContent>
            </Card>
          </Link>
        ))}
      </section>

      <p className="text-xs text-muted-foreground">
        Runs fully offline (deterministic) with no API key. Set <code>LLM_API_KEY</code> for live LLM-written copy on the Notifications page.
      </p>
    </main>
  );
}
```

- [ ] **Step 2: Set the page title**

In `src/app/layout.tsx`, set the exported `metadata` title/description:

```tsx
export const metadata = {
  title: "Digital Twin Notification Lab",
  description: "Simulate A/B tests for personalized notifications against LLM-infused digital twins.",
};
```

- [ ] **Step 3: Verify manually**

Run `npm run dev`, open `http://localhost:3000`.
Expected: hero + loop diagram + a working "Generate 1,000 twins" button, and five clickable beat cards that navigate to each page.

- [ ] **Step 4: Commit**

```bash
git add -A && git commit -m "feat: landing page with loop narrative"
```

### Task 8.4: Seed script

**Files:**
- Create: `scripts/seed.ts`

- [ ] **Step 1: Implement**

Create `scripts/seed.ts`:

```ts
import { getDb, saveCohort, countTwins } from "../src/lib/db";
import { generateCohort } from "../src/lib/sim/generator";

const size = Number(process.env.COHORT ?? 1000);
const seed = process.env.SEED ?? "demo";
const db = getDb();
saveCohort(db, generateCohort(size, seed));
console.log(`seeded ${countTwins(db)} twins (seed="${seed}") → ${process.env.DB_PATH ?? "data/lab.db"}`);
```

- [ ] **Step 2: Verify**

Run: `npm run seed`
Expected: `seeded 1000 twins (seed="demo") → data/lab.db`. Opening `/cohort` shows the cohort without clicking Generate.

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "feat: seed script"
```

### Task 8.5: README + judge demo script

**Files:**
- Create: `README.md`

- [ ] **Step 1: Write the README**

Create `README.md`:

````md
# Digital Twin Notification Lab

Turn granular (synthetic) user data into thousands of LLM-infused **digital twins**, generate
personalized wellness-app notifications, and **A/B-test** notification strategies against the twins
in accelerated time — with a **self-improving optimizer loop** and **sim-vs-real calibration**.

> Decisions that take days of live A/B testing resolve in seconds. Inspired by
> [MiroFish](https://github.com/666ghj/MiroFish)'s multi-agent simulation; built independently (MIT).

## The loop

`real signal → digital twins → simulate → A/B + optimize → calibrate ↔ real → repeat`

## Quickstart

```bash
npm install
npm run seed          # generate + persist 1,000 synthetic twins
npm run dev           # http://localhost:3000
```

Runs **fully offline** (deterministic) with no API key. For live LLM-written copy on the
Notifications page, copy `.env.example` → `.env.local` and set `LLM_API_KEY` (any OpenAI-compatible
endpoint via `LLM_BASE_URL`).

```bash
npm test              # watch tests
npm run test:run      # one-shot
GENERATIONS=50 npm run campaign   # headless overnight optimizer
```

## What each page shows (demo walkthrough)

1. **Overview** — the loop diagram; click **Generate 1,000 twins**.
2. **Cohort** — distributions of age, motivation, emotion, nationality. *These stand in for real chatbot-profiled users.*
3. **Notifications** — pick a twin, read its chat, generate a personalized notification + send time + the rationale.
4. **Experiments** — define Variant A vs B (tone/timing/depth), run it on the whole cohort, get a winner + lift % + p-value + opens-by-hour, in under a second.
5. **Campaign** — hit **Run overnight (auto)**: the optimizer evolves the winner across generations; the improvement curve climbs.
6. **Calibration** — add "real-user test" batches; watch the prediction gap shrink as the lab earns trust.

## Judge talk track (90 seconds)

- "Here are 1,000 users we legally can't see — so they're synthetic, but granular: motivations, emotions, problems." *(Cohort)*
- "This is the product: a notification written for *this* person, at *their* best hour." *(Notifications)*
- "Normally we'd wait two days to A/B this. Watch — winner, +30% lift, p < 0.01, in one second." *(Experiments)*
- "Now it improves itself. Each result breeds the next test. Leave it overnight and it compounds." *(Campaign)*
- "But can we trust the sim? We calibrate against real tests — the gap shrinks as real data accumulates." *(Calibration)*
- "That's the loop: real signal → twins → simulate → optimize → calibrate → better decisions, faster."

## Architecture

- **Offline-first deterministic core** (`src/lib/sim/model.ts`) models each twin's reaction from its traits — no API key, instant, reproducible. That's what makes 1,000-twin runs and the live demo reliable.
- **LLM layer** (`src/lib/llm.ts`) writes notification copy + analysis (optional). Big sims use the mock; the Notifications page uses the real model when a key is set.
- **Stack:** Next.js (App Router) · TypeScript · Tailwind + shadcn/ui · Recharts · better-sqlite3 · Vitest.

## How it maps to MiroFish

| MiroFish | Here |
|---|---|
| seed → personas | synthetic twins with granular traits |
| agents with personality + memory | `Twin` traits + synthetic conversation |
| God's-eye variable injection | an A/B variant is the injected variable |
| simulate → report | `runExperiment` + analysis |
| *(not in MiroFish)* | closed optimizer loop + real-data calibration → compounding accuracy |

## Notes / gotchas

- Node 20+. `better-sqlite3` builds a native binary on install (Xcode CLT on macOS).
- The SQLite file lives at `data/lab.db` (gitignored). Delete it to reset all state.
- Route handlers run on the Node.js runtime (default) — required for the native db.

## License

MIT. No MiroFish code is used; the concept is referenced, not copied (MiroFish is AGPL-3.0).
````

- [ ] **Step 2: Commit**

```bash
git add -A && git commit -m "docs: readme + judge demo script"
```

### Task 8.6: Full test sweep

- [ ] **Step 1: Run everything**

Run: `npm run test:run`
Expected: all suites pass — `rng`, `stats`, `generator`, `db`, `aggregate`, `strategies`, `llm`, `notification`, `model`, `experiment`, `optimizer`, `campaign`, `calibration`, `smoke`.

- [ ] **Step 2: Typecheck + build**

Run: `npx tsc --noEmit && npm run build`
Expected: no type errors; Next build completes.

- [ ] **Step 3: Commit**

```bash
git add -A && git commit -m "chore: green test sweep + build"
```

---

## Self-Review (run against the spec)

### 1. Spec coverage

| Spec requirement | Where |
|---|---|
| Notification generated from conversation **and** profile | Task 3.2 (depth-2 uses `twin.conversation`) + 3.3 |
| Attach an optimal **time** to the notification | Task 3.3 `buildSendHour` + `peakHourFor` |
| A/B test the engine (system prompt, time, content/tone) | `Strategy` (1.1, 3.1) varies `systemPrompt`/`timingPolicy`/`tone`/`depth`; Phase 5 |
| Infuse agents with each customer's characteristics (general + behavioral/emotional/motivational) | Task 2.1 `Twin` (demographic + `Trait` + emotion/motivation/problem); model consumes them (4.1) |
| ~1,000 agents = 1,000 real-data users | cohort size (2.4/8.4), `runExperiment` scales (5.1) |
| Simulate the A/B on agents like real people; **time series** | Task 4.1 reactions + Task 5.1 `timeSeries` |
| Close replication of reality | Phase 7 calibration |
| Cannot use real data → **synthetic** | Task 2.1 generator |
| Website hosted locally, **nice front end** | Phases 2,3,5,6,7,8 (shadcn/ui + Recharts) |
| End-to-end: A/B + notifications + simulation | Phases 3 + 5 + 4 wired through the UI |
| Feedback loops back into another A/B test | Task 6.1 optimizer + 6.2 campaign |
| Runs continuously / **overnight** | Task 6.4 auto-run + 6.5 headless script |
| Effect **compounds**, test/assimilate faster | Task 6.4 improvement curve + Phase 7 gap-shrink |
| Use **MiroFish principles** | §2 mapping (referenced throughout) |
| Demo so judges understand | §4 narrative + Task 8.2/8.3 landing + 8.5 talk track |
| Accessible, not overcomplicated, throwaway | single stack, offline-first, SQLite, one `npm run dev` |

No spec gaps found.

### 2. Placeholder scan

No `TBD`/`TODO`/"add error handling"/"write tests for the above" remain — every code step contains complete, runnable code and every test step contains real assertions. Two **intentional** simplifications (documented, not placeholders): (a) API/UI layers are verified with concrete `curl`/manual steps rather than Next-internal harness tests — the logic they wrap is unit-tested in `src/lib`; (b) `CampaignState.running` is informational (auto-run is client-driven via the interval in Task 6.4) — kept in the type for a future server-driven runner, not read on the server. Neither blocks the build.

### 3. Type / naming consistency

Checked the names that cross task boundaries:
- `Strategy` fields (`tone`, `timingPolicy`, `personalizationDepth`, `maxLength`, `systemPrompt`, `generation`, `parentId`) are produced only via `makeStrategy` (3.1) and consumed identically in `llm.ts` (3.2), `notification.ts` (3.3), `model.ts` (4.1), `optimizer.ts` (6.1).
- `VariantResult.compositeScore` is written by `aggregateVariant` (5.1, via `compositeScore` from 4.1) and read by `optimizer.ts` (6.1) and the UI tables (5.3) — consistent.
- `ExperimentResult` (`variants`, `winner`, `controlId`, `liftPct`, `pValueOpenRate`, `significant`, `timeSeries`) defined in 1.1, produced in 5.1, consumed in 5.3/6.2/llm analysis — consistent.
- `StrategySpec` is exported from `strategies.ts` (3.1) and imported by `optimizer.ts` (6.1).
- Provider surface (`LlmProvider`, `MockProvider`, `OpenAiProvider`, `getProvider`, `draftNotification`, `analyzeExperiment`) identical across 3.2 and every caller.
- DB surface (`getDb`, `openDb`, `saveCohort`, `getCohort`, `countTwins`, `kvGet`, `kvSet`) identical across 2.2 and all routes/scripts.

No mismatches found (no `clearLayers()`-vs-`clearFullLayers()`-class drift).

---

## Appendix — suggested build order & parallelization

- **Critical path:** Phase 0 → 1 → 2 → 3 → 4 → 5. After Phase 5 you already have the headline demo (cohort → personalized notification → A/B with stats + time series).
- **Independent add-ons:** Phase 6 (feedback loop) and Phase 7 (calibration) each depend only on Phases 1–5; build in either order. Phase 8 (polish) can start as soon as Phase 2 exists.
- **If splitting into separate plans** (per the Scope Check): cut at (A) Foundations+Cohort+Notification [0–3], (B) Simulation+A/B [4–5], (C) Feedback loop [6], (D) Calibration [7], (E) Polish [8]. Each produces working, testable software.

