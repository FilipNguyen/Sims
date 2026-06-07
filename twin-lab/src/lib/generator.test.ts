import { describe, it, expect } from "vitest";
import { generateCohort, generateTwin, describeTwin } from "./generator";

const avg = <T>(g: T[], f: (t: T) => number) => g.reduce((s, t) => s + f(t), 0) / g.length;

describe("generateCohort", () => {
  it("creates n unique twins, deterministically", () => {
    const a = generateCohort(50, "g");
    expect(a).toHaveLength(50);
    expect(new Set(a.map((t) => t.id)).size).toBe(50);
    expect(a).toEqual(generateCohort(50, "g"));
  });

  it("keeps every normalized field in range and coherent", () => {
    for (const t of generateCohort(300, "r")) {
      for (const v of Object.values(t.bigFive)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
      for (const v of Object.values(t.traits)) { expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); }
      expect(t.activeWindow.startHour).toBeLessThan(t.activeWindow.endHour);
      expect(t.preferredCadenceDays).toBeGreaterThanOrEqual(1);
      expect(t.preferredCadenceDays).toBeLessThanOrEqual(4);
      expect(t.usage.sessionsPerWeek).toBeGreaterThanOrEqual(0);
      expect(t.usage.sessionsPerWeek).toBeLessThanOrEqual(14);
      expect(t.conversation.length).toBeGreaterThanOrEqual(4);
    }
  });

  it("encodes BigFive→behavior coherence", () => {
    const c = generateCohort(3000, "coh");
    const hiN = c.filter((t) => t.bigFive.neuroticism > 0.7);
    const loN = c.filter((t) => t.bigFive.neuroticism < 0.3);
    expect(avg(hiN, (t) => t.traits.churnRisk)).toBeGreaterThan(avg(loN, (t) => t.traits.churnRisk));

    const hiC = c.filter((t) => t.bigFive.conscientiousness > 0.7);
    const loC = c.filter((t) => t.bigFive.conscientiousness < 0.3);
    expect(avg(hiC, (t) => t.traits.selfEfficacy)).toBeGreaterThan(avg(loC, (t) => t.traits.selfEfficacy));
  });

  it("describeTwin returns a usable brief", () => {
    expect(describeTwin(generateTwin("d", 0)).length).toBeGreaterThan(60);
  });
});
