import { describe, it, expect } from "vitest";
import { newCampaign, runGeneration } from "./campaign";
import { generateCohort } from "./generator";
import { SEED_STRATEGIES } from "./strategies";

describe("campaign", () => {
  it("starts at generation 0", () => {
    const c = newCampaign("c1", SEED_STRATEGIES);
    expect(c.generation).toBe(0);
    expect(c.history).toHaveLength(0);
  });

  it("advances a generation and records an outcome", () => {
    const out = runGeneration(newCampaign("c1", SEED_STRATEGIES), generateCohort(1000, "camp"), 20, "s");
    expect(out.state.generation).toBe(1);
    expect(out.state.history).toHaveLength(1);
    expect(out.outcome.bestScore).toBeGreaterThan(0);
  });

  it("improves (or holds) the best score across generations", () => {
    const cohort = generateCohort(1500, "camp2");
    let state = newCampaign("c1", SEED_STRATEGIES);
    const scores: number[] = [];
    for (let i = 0; i < 6; i++) {
      const out = runGeneration(state, cohort, 20, "s");
      state = out.state;
      scores.push(out.outcome.bestScore);
    }
    expect(Math.max(...scores.slice(3))).toBeGreaterThanOrEqual(scores[0]);
  });
});
