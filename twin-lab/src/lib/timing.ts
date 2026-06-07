import type { Twin, Strategy } from "./types";

/** The single best moment for this twin, inside their active window. */
export function peakHourFor(twin: Twin): number {
  const { startHour, endHour } = twin.activeWindow;
  const span = endHour - startHour;
  return Math.round(startHour + span * (0.4 + 0.2 * twin.traits.noveltySeeking));
}

function circularDist(a: number, b: number): number {
  const d = Math.abs(a - b) % 24;
  return Math.min(d, 24 - d);
}

/** 1 at the peak, decaying linearly to 0 by 6 hours away (circular over 24h). */
export function computeTimingFit(sendHour: number, twin: Twin): number {
  return Math.max(0, 1 - circularDist(sendHour, peakHourFor(twin)) / 6);
}

/** Resolve a strategy's timing policy to a concrete local send hour for this twin. */
export function buildSendHour(strategy: Strategy, twin: Twin): number {
  switch (strategy.timingPolicy) {
    case "fixed_morning": return 8;
    case "fixed_evening": return 20;
    case "active_window": return Math.round((twin.activeWindow.startHour + twin.activeWindow.endHour) / 2);
    case "predicted_peak": return peakHourFor(twin);
  }
}
