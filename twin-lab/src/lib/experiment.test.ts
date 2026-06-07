import { describe, it, expect } from "vitest";
import { runExperiment, compositeScore } from "./experiment";
import { generateCohort } from "./generator";
import { makeStrategy, SEED_STRATEGIES } from "./strategies";

const cohort = generateCohort(2000, "exp");

describe("runExperiment", () => {
  it("aggregates variants, builds a 30-day retention curve, and a valid p-value", () => {
    const r = runExperiment(cohort, SEED_STRATEGIES, 30, "s1");
    expect(r.variants).toHaveLength(2);
    expect(r.retentionCurve).toHaveLength(30);
    expect(r.pValueD30).toBeGreaterThanOrEqual(0);
    expect(r.pValueD30).toBeLessThanOrEqual(1);
    for (const v of r.variants) {
      expect(v.d1Retention).toBeGreaterThanOrEqual(v.d30Retention); // retention decays
      expect(v.churnRate).toBeCloseTo(1 - v.d30Retention, 6);
    }
  });

  it("is deterministic", () => {
    expect(runExperiment(cohort, SEED_STRATEGIES, 30, "s1")).toEqual(runExperiment(cohort, SEED_STRATEGIES, 30, "s1"));
  });

  it("picks the better strategy as a significant winner", () => {
    const good = makeStrategy({ tone: "warm", timingPolicy: "predicted_peak", cadenceDays: 2, personalizationDepth: 2, label: "Good" });
    const bad = makeStrategy({ tone: "playful", timingPolicy: "fixed_morning", cadenceDays: 1, personalizationDepth: 0, label: "Bad" });
    const r = runExperiment(cohort, [bad, good], 30, "s2"); // bad = control
    expect(r.winner?.strategyId).toBe(good.id);
    expect(r.significant).toBe(true);
    expect(r.liftPct!).toBeGreaterThan(0);
  });
});

describe("compositeScore", () => {
  it("rises with D30 retention", () => {
    const base = { d7Retention: 0.5, d30Retention: 0.3, avgSessionsPerUser: 10, avgEngagementMinutes: 30, avgSentiment: 0.6 };
    expect(compositeScore({ ...base, d30Retention: 0.6 })).toBeGreaterThan(compositeScore(base));
  });
});
