import { describe, it, expect } from "vitest";
import { generateAgents } from "./agents";
import { runTest } from "./sim";

describe("runTest", () => {
  const agents = generateAgents(50, "wellness + mental health + astrology chatbot, contextual notifications");
  const { result, viz } = runTest("scenario", agents, 21, "s");

  it("simulates both arms across the cohort with per-day frames", () => {
    expect(result.control.n).toBe(50);
    expect(result.variant.n).toBe(50);
    expect(viz.control).toHaveLength(50);
    expect(viz.variant).toHaveLength(50);
    expect(viz.variant[0].frames).toHaveLength(21);
  });

  it("contextual + well-timed notifications win on retention and conversations", () => {
    expect(result.variant.retention).toBeGreaterThan(result.control.retention);
    expect(result.variant.conversationsPerUser).toBeGreaterThan(result.control.conversationsPerUser);
    expect(result.winner).toBe("variant");
    expect(result.significant).toBe(true);
  });

  it("is deterministic and surfaces vivid, contextual examples", () => {
    const again = runTest("scenario", agents, 21, "s");
    expect(again.result.variant.retention).toBe(result.variant.retention);
    expect(result.examples.length).toBeGreaterThanOrEqual(3);
    expect(result.examples[0].variant.contextual).toBe(true);
  });

  it("never reactivates a churned agent in the animation frames", () => {
    for (const a of viz.control) {
      let churned = false;
      for (const f of a.frames) {
        if (!f.active) churned = true;
        if (churned) expect(f.active).toBe(false);
      }
    }
  });
});
