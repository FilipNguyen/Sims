import type { Twin, Strategy, Tone, EmotionalState } from "./types";
import { computeTimingFit } from "./timing";
import { clamp01 } from "./rng";

const logistic = (x: number) => 1 / (1 + Math.exp(-x));

// How well each tone fits each emotional state (0..1). Hand-tuned, explainable.
const TONE_FIT: Record<Tone, Record<EmotionalState, number>> = {
  warm:        { discouraged: 0.92, overwhelmed: 0.88, frustrated: 0.82, anxious: 0.85, neutral: 0.72, hopeful: 0.78, motivated: 0.68, content: 0.72 },
  coach:       { discouraged: 0.32, overwhelmed: 0.30, frustrated: 0.48, anxious: 0.38, neutral: 0.70, hopeful: 0.82, motivated: 0.95, content: 0.74 },
  clinical:    { discouraged: 0.58, overwhelmed: 0.78, frustrated: 0.60, anxious: 0.82, neutral: 0.74, hopeful: 0.58, motivated: 0.58, content: 0.66 },
  playful:     { discouraged: 0.38, overwhelmed: 0.30, frustrated: 0.40, anxious: 0.34, neutral: 0.80, hopeful: 0.84, motivated: 0.90, content: 0.86 },
  stoic:       { discouraged: 0.55, overwhelmed: 0.70, frustrated: 0.72, anxious: 0.68, neutral: 0.74, hopeful: 0.60, motivated: 0.66, content: 0.70 },
  cheerleader: { discouraged: 0.34, overwhelmed: 0.28, frustrated: 0.36, anxious: 0.32, neutral: 0.72, hopeful: 0.88, motivated: 0.92, content: 0.84 },
};

export function toneFit(tone: Tone, emotion: EmotionalState): number {
  return TONE_FIT[tone][emotion];
}

/** Relevance from personalization depth (deeper copy = more on-target). */
export function relevanceOf(strategy: Strategy): number {
  return 0.3 + 0.35 * strategy.personalizationDepth; // 0.30 / 0.65 / 1.00
}

/** Probability a sent notification gets opened, given current momentum/fatigue. */
export function openProbability(twin: Twin, strategy: Strategy, sendHour: number, momentum: number, fatigue: number): number {
  const timingFit = computeTimingFit(sendHour, twin);
  const tf = toneFit(strategy.tone, twin.emotionalState);
  const rel = relevanceOf(strategy);
  const fresh = strategy.tone === "playful" || strategy.tone === "cheerleader" ? 1 : 0;
  const logit =
    -0.5 +
    2.0 * twin.traits.engagementPropensity +
    1.6 * twin.traits.notificationSensitivity * timingFit +
    1.0 * rel +
    0.8 * tf +
    0.6 * momentum -
    1.8 * fatigue +
    0.4 * twin.traits.noveltySeeking * fresh;
  return logistic(logit);
}

/** Probability the user opens the app on their own that day (no notification needed). */
export function organicOpenProbability(twin: Twin, momentum: number, fatigue: number): number {
  const base = Math.min(1, twin.usage.sessionsPerWeek / 7);
  return clamp01(base * (0.4 + 0.6 * momentum) * (1 - 0.4 * fatigue));
}

/** Daily churn hazard. Tuned so a 30-day journey lands retention in a realistic band. */
export function churnProbability(twin: Twin, momentum: number, fatigue: number, daysSinceEngage: number, streak: number): number {
  const t = twin.traits;
  const logit =
    -3.0 +
    2.2 * fatigue +
    0.18 * daysSinceEngage +
    1.6 * t.churnRisk -
    1.6 * momentum -
    0.06 * streak -
    1.2 * t.intrinsicMotivation -
    0.6 * t.selfEfficacy;
  return logistic(logit);
}
