import type { Strategy, Tone, TimingPolicy } from "./types";
import { hashSeed } from "./rng";

const TONE_GUIDE: Record<Tone, string> = {
  warm: "Write like a kind friend: gentle, encouraging, first-name energy.",
  coach: "Write like a no-nonsense coach: direct, motivating, action-first.",
  clinical: "Write like a calm clinician: precise, factual, reassuring.",
  playful: "Write with light, playful energy: a wink, one emoji at most.",
  stoic: "Write with calm, grounded stoicism: brief, matter-of-fact, no hype.",
  cheerleader: "Write with bright, high-energy cheer: celebrate them, exclamation allowed.",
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
  cadenceDays: number;
  personalizationDepth: 0 | 1 | 2;
  maxLength?: number;
  label?: string;
  generation?: number;
  parentId?: string;
}

export function makeStrategy(spec: StrategySpec): Strategy {
  const maxLength = spec.maxLength ?? 140;
  const generation = spec.generation ?? 0;
  const id = `s_${hashSeed(spec.tone, spec.timingPolicy, spec.cadenceDays, spec.personalizationDepth, maxLength, generation, spec.parentId ?? "")}`;
  const label = spec.label ?? `${spec.tone}/${spec.timingPolicy}/c${spec.cadenceDays}/d${spec.personalizationDepth}`;
  return {
    id,
    label,
    tone: spec.tone,
    timingPolicy: spec.timingPolicy,
    cadenceDays: spec.cadenceDays,
    personalizationDepth: spec.personalizationDepth,
    maxLength,
    systemPrompt: systemPromptFor(spec.tone, spec.personalizationDepth),
    generation,
    parentId: spec.parentId,
  };
}

export const SEED_STRATEGIES: Strategy[] = [
  makeStrategy({ tone: "warm", timingPolicy: "fixed_morning", cadenceDays: 1, personalizationDepth: 1, label: "Control" }),
  makeStrategy({ tone: "coach", timingPolicy: "active_window", cadenceDays: 2, personalizationDepth: 2, label: "Variant B" }),
];
