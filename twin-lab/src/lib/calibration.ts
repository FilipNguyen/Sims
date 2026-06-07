import { seededRng, clamp01 } from "./rng";
import { mean } from "./stats";

// The hidden "reality" the sim approximates: slightly lower than sim (optimism bias) + floor.
const BIAS = 0.85;
const FLOOR = 0.02;

export interface CalibrationState {
  samples: number;
  calibrationFactor: number;
  gapHistory: { samples: number; gap: number }[];
}

export function trueRateFor(simValue: number): number {
  return clamp01(simValue * BIAS + FLOOR);
}

/** A "real-user test" of n users: a noisy estimate of the true retention rate. */
export function drawRealSample(simValue: number, n: number, salt: string): number {
  const rng = seededRng(salt);
  const p = trueRateFor(simValue);
  let hits = 0;
  for (let i = 0; i < n; i++) if (rng() < p) hits++;
  return hits / n;
}

/**
 * Learn a scalar correction from accumulated real samples; report the gap between
 * the calibrated prediction and the (hidden) true rate at each step.
 * gap = |simValue * factor − trueRate| = |meanReal − trueRate| → 0 by LLN.
 */
export function fitCalibration(simValue: number, reals: number[]): CalibrationState {
  const gapHistory: { samples: number; gap: number }[] = [];
  let factor = 1;
  for (let i = 0; i < reals.length; i++) {
    const meanReal = mean(reals.slice(0, i + 1));
    factor = simValue > 0 ? meanReal / simValue : 1;
    gapHistory.push({ samples: i + 1, gap: Math.abs(simValue * factor - trueRateFor(simValue)) });
  }
  return { samples: reals.length, calibrationFactor: factor, gapHistory };
}
