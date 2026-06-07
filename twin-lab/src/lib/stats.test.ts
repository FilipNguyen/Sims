import { describe, it, expect } from "vitest";
import { normalCdf, twoProportionZTest } from "./stats";

describe("stats", () => {
  it("normalCdf matches known quantiles", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 5);
    expect(normalCdf(1.96)).toBeCloseTo(0.975, 3);
  });
  it("z-test: clear difference ⇒ tiny p, no difference ⇒ large p", () => {
    expect(twoProportionZTest(300, 500, 200, 500).pValue).toBeLessThan(0.001);
    expect(twoProportionZTest(250, 500, 252, 500).pValue).toBeGreaterThan(0.5);
  });
  it("z-test handles zero variance without NaN", () => {
    const { z, pValue } = twoProportionZTest(0, 100, 0, 100);
    expect(Number.isNaN(z)).toBe(false);
    expect(pValue).toBe(1);
  });
});
