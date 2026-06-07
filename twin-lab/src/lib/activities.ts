import type { Agent, Activity } from "./types";
import { PATTERN_HOUR } from "./notify";

// Chronotype shifts the whole routine later for evening/night people.
const SHIFT: Record<Agent["usagePattern"], number> = { morning: -1, midday: 0, evening: 1, late_night: 2 };

/** A realistic daily routine: what the agent is doing at a given absolute hour (0..47). */
export function activityAt(agent: Agent, hour: number): Activity {
  const x = (((hour % 24) - SHIFT[agent.usagePattern]) % 24 + 24) % 24;
  if (x < 6 || x >= 23) return "sleep";
  if (x < 8) return "commute";   // morning routine + commute
  if (x < 12) return "work";
  if (x < 13) return "meal";     // lunch
  if (x < 17) return "work";
  if (x < 18) return "commute";  // evening commute
  if (x < 19) return "errand";
  if (x < 20) return "meal";     // dinner
  return "leisure";              // ~20–23: evening wind-down (the engagement peak)
}

/** Is the agent reachable right now? Free during meals/leisure, or at their habitual phone hour. */
export function receptive(agent: Agent, hour: number): boolean {
  const a = activityAt(agent, hour);
  if (a === "sleep") return false;
  if (a === "leisure" || a === "meal") return true;
  const peak = PATTERN_HOUR[agent.usagePattern];
  const h = hour % 24;
  return Math.min(Math.abs(h - peak), 24 - Math.abs(h - peak)) <= 1;
}

export const ACTIVITY_META: Record<Activity, { label: string; emoji: string; room: string; bg: string }> = {
  sleep:   { label: "asleep",      emoji: "😴", room: "🛏️", bg: "#c7d2fe" },
  commute: { label: "commuting",   emoji: "🚶", room: "🚌", bg: "#e2e8f0" },
  work:    { label: "at work",     emoji: "💻", room: "🖥️", bg: "#fef3c7" },
  meal:    { label: "eating",      emoji: "🍽️", room: "🍽️", bg: "#fed7aa" },
  errand:  { label: "out & about", emoji: "🛒", room: "🌆", bg: "#bbf7d0" },
  leisure: { label: "relaxing",    emoji: "🛋️", room: "🛋️", bg: "#bfdbfe" },
};

export const clockLabel = (hour: number): string => {
  const day = Math.floor(hour / 24) + 1;
  const h = hour % 24;
  return `Day ${day} · ${String(h).padStart(2, "0")}:00`;
};
