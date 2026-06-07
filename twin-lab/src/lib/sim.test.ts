import { describe, it, expect } from "vitest";
import { generateAgents } from "./agents";
import { runTest } from "./sim";

describe("runTest (48-hour, activity-driven)", () => {
  const agents = generateAgents(50, "wellness + mental health + astrology chatbot");
  const { result, viz } = runTest("scenario", agents, 48, "s");

  it("simulates both arms hour-by-hour", () => {
    expect(result.hours).toBe(48);
    expect(viz.variant[0].frames).toHaveLength(48);
    expect(result.engagementByHour).toHaveLength(48);
  });

  it("right-time contextual notifications re-engage far more than generic 9am pings", () => {
    expect(result.variant.reEngageRate).toBeGreaterThan(result.control.reEngageRate);
    expect(result.variant.rightTimeRate).toBeGreaterThan(result.control.rightTimeRate);
    expect(result.variant.conversationsPerUser).toBeGreaterThan(result.control.conversationsPerUser);
    expect(result.winner).toBe("variant");
    expect(result.significant).toBe(true);
  });

  it("agents follow a realistic daily routine", () => {
    const f = viz.variant[0].frames;
    expect(f.some((x) => x.activity === "sleep")).toBe(true);
    expect(f.some((x) => x.activity === "work")).toBe(true);
    expect(f.some((x) => x.activity === "leisure")).toBe(true);
    // night flag matches the small hours
    expect(f[2].night).toBe(true); // hour 2 = 02:00
  });

  it("is deterministic and surfaces contextual examples", () => {
    const again = runTest("scenario", agents, 48, "s");
    expect(again.result.variant.reEngageRate).toBe(result.variant.reEngageRate);
    expect(result.examples[0].variant.contextual).toBe(true);
  });
});
