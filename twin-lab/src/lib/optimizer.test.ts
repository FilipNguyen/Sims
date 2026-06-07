import { describe, it, expect } from "vitest";
import { proposeNextGeneration } from "./optimizer";
import { SEED_STRATEGIES } from "./strategies";
import type { VariantResult } from "./types";

const variant = (strategyId: string, compositeScore: number): VariantResult => ({
  strategyId, label: "x", n: 100,
  d1Retention: 0.9, d7Retention: 0.6, d30Retention: compositeScore, churnRate: 1 - compositeScore,
  avgSessionsPerUser: 10, avgOpensPerUser: 8, avgEngagementMinutes: 30, avgSentiment: 0.6, compositeScore,
});

const results = [variant(SEED_STRATEGIES[0].id, 0.40), variant(SEED_STRATEGIES[1].id, 0.60)];

describe("proposeNextGeneration", () => {
  it("returns ≥2 strategies tagged with the new generation", () => {
    const next = proposeNextGeneration(SEED_STRATEGIES, results, 1, "s");
    expect(next.length).toBeGreaterThanOrEqual(2);
    expect(next.every((s) => s.generation === 1)).toBe(true);
  });

  it("carries the higher-scoring parent's genome forward as Champion", () => {
    const champ = proposeNextGeneration(SEED_STRATEGIES, results, 1, "s").find((s) => s.label === "Champion")!;
    const best = SEED_STRATEGIES[1];
    expect([champ.tone, champ.timingPolicy, champ.cadenceDays, champ.personalizationDepth])
      .toEqual([best.tone, best.timingPolicy, best.cadenceDays, best.personalizationDepth]);
  });

  it("produces unique ids and is deterministic", () => {
    const next = proposeNextGeneration(SEED_STRATEGIES, results, 1, "s");
    expect(new Set(next.map((s) => s.id)).size).toBe(next.length);
    expect(proposeNextGeneration(SEED_STRATEGIES, results, 1, "s")).toEqual(next);
  });
});
