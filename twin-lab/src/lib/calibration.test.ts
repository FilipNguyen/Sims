import { describe, it, expect } from "vitest";
import { trueRateFor, drawRealSample, fitCalibration } from "./calibration";
import { mean } from "./stats";

describe("calibration", () => {
  it("trueRateFor stays in [0,1] and is monotonic", () => {
    expect(trueRateFor(0)).toBeGreaterThanOrEqual(0);
    expect(trueRateFor(1)).toBeLessThanOrEqual(1);
    expect(trueRateFor(0.6)).toBeGreaterThan(trueRateFor(0.3));
  });
  it("drawRealSample is deterministic and a valid rate", () => {
    expect(drawRealSample(0.5, 40, "x")).toBe(drawRealSample(0.5, 40, "x"));
    const v = drawRealSample(0.5, 40, "x");
    expect(v).toBeGreaterThanOrEqual(0);
    expect(v).toBeLessThanOrEqual(1);
  });
  it("the calibrated gap shrinks as real samples accumulate", () => {
    const sim = 0.6;
    const reals = Array.from({ length: 60 }, (_, i) => drawRealSample(sim, 40, `s${i}`));
    const state = fitCalibration(sim, reals);
    expect(state.samples).toBe(60);
    expect(mean(state.gapHistory.slice(-10).map((g) => g.gap))).toBeLessThanOrEqual(state.gapHistory[0].gap);
  });
});
