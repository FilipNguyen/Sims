import { describe, it, expect } from "vitest";
import { simulateJourney } from "./journey";
import { generateTwin, generateCohort } from "./generator";
import { makeStrategy } from "./strategies";

const good = makeStrategy({ tone: "warm", timingPolicy: "predicted_peak", cadenceDays: 2, personalizationDepth: 2 });
const bad = makeStrategy({ tone: "playful", timingPolicy: "fixed_morning", cadenceDays: 1, personalizationDepth: 0 });

describe("simulateJourney", () => {
  it("is deterministic", () => {
    const t = generateTwin("j", 0);
    expect(simulateJourney(t, good, 30, "s")).toEqual(simulateJourney(t, good, 30, "s"));
  });

  it("never reactivates a churned user", () => {
    for (const t of generateCohort(300, "jr")) {
      const j = simulateJourney(t, bad, 30, "s");
      if (j.churnedOnDay !== null) {
        for (let i = j.churnedOnDay - 1; i < j.dailyActive.length; i++) expect(j.dailyActive[i]).toBe(false);
      }
    }
  });

  it("lands retention in a realistic band, and a good strategy beats a bad one on D30", () => {
    const cohort = generateCohort(2000, "jb");
    const d30 = (strat: ReturnType<typeof makeStrategy>) =>
      cohort.reduce((a, t) => a + (simulateJourney(t, strat, 30, "s").d30 ? 1 : 0), 0) / cohort.length;
    const g = d30(good);
    const b = d30(bad);
    expect(g).toBeGreaterThan(b);
    expect(g).toBeLessThan(0.98);
    expect(b).toBeGreaterThan(0.02);
  });
});
