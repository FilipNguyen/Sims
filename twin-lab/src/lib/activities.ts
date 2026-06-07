import type { Agent, Activity } from "./types";
import { PATTERN_HOUR } from "./notify";
import { hashSeed, clamp01 } from "./rng";

// Chronotype shifts the whole routine later for evening/night people.
const SHIFT: Record<Agent["usagePattern"], number> = { morning: -1, midday: 0, evening: 1, late_night: 2 };

/** A realistic daily routine: what the agent is doing at a given absolute hour (0..47). */
export function activityAt(agent: Agent, hour: number): Activity {
  const x = (((hour % 24) - SHIFT[agent.usagePattern]) % 24 + 24) % 24;
  const v = hashSeed(agent.id) % 3; // small per-person variation
  if (x < 6 || x >= 23) return "sleep";
  if (x < 7) return "shower";
  if (x < 8) return "breakfast";
  if (x < 9) return "commute";
  if (x < 12) return "work";
  if (x < 13) return "lunch";
  if (x < 17) return "work";
  if (x < 18) return "commute";
  if (x < 19) return v === 0 ? "gym" : v === 1 ? "errand" : "social";
  if (x < 20) return "cooking";
  if (x < 21) return v === 2 ? "social" : "leisure";
  if (x < 22) return "leisure";
  return "winddown";
}

const RECEPTIVE: Record<Activity, boolean> = {
  sleep: false, shower: false, commute: false, work: false, gym: false, errand: false,
  breakfast: true, lunch: true, cooking: true, social: true, leisure: true, winddown: true,
};

/** Is the agent reachable right now? Free during meals/leisure, or at their habitual phone hour. */
export function receptive(agent: Agent, hour: number): boolean {
  if (RECEPTIVE[activityAt(agent, hour)]) return true;
  const peak = PATTERN_HOUR[agent.usagePattern];
  const h = hour % 24;
  return Math.min(Math.abs(h - peak), 24 - Math.abs(h - peak)) <= 1 && activityAt(agent, hour) !== "sleep";
}

// How free/reachable they actually are, as a probability — nobody is reliably free even
// at their "usual" hour (meetings run over, life happens). Drives realistic right-time delivery.
const REACH: Record<Activity, number> = {
  sleep: 0.01, shower: 0.04, commute: 0.22, work: 0.10, gym: 0.06, errand: 0.28,
  breakfast: 0.5, lunch: 0.58, cooking: 0.46, social: 0.42, leisure: 0.78, winddown: 0.7,
};

/** Probability the agent is actually reachable at this hour (0..1). */
export function receptivity(agent: Agent, hour: number): number {
  let p = REACH[activityAt(agent, hour)];
  const peak = PATTERN_HOUR[agent.usagePattern];
  const h = hour % 24;
  const dist = Math.min(Math.abs(h - peak), 24 - Math.abs(h - peak));
  if (dist <= 1) p += 0.12;
  else if (dist <= 2) p += 0.06;
  return clamp01(p);
}

export const ACTIVITY_META: Record<Activity, { label: string; emoji: string; room: string; bg: string }> = {
  sleep:     { label: "asleep",       emoji: "😴", room: "🛏️", bg: "#c7d2fe" },
  shower:    { label: "showering",    emoji: "🚿", room: "🚿", bg: "#bae6fd" },
  breakfast: { label: "breakfast",    emoji: "🍳", room: "🍳", bg: "#fde68a" },
  commute:   { label: "commuting",    emoji: "🚶", room: "🚌", bg: "#e2e8f0" },
  work:      { label: "at work",      emoji: "💻", room: "🖥️", bg: "#fef3c7" },
  lunch:     { label: "lunch",        emoji: "🥪", room: "🍽️", bg: "#fed7aa" },
  gym:       { label: "at the gym",   emoji: "🏃", room: "🏋️", bg: "#99f6e4" },
  errand:    { label: "running errands", emoji: "🛒", room: "🌆", bg: "#bbf7d0" },
  cooking:   { label: "cooking",      emoji: "🍳", room: "🍳", bg: "#fdba74" },
  social:    { label: "with friends", emoji: "🗣️", room: "👥", bg: "#fbcfe8" },
  leisure:   { label: "relaxing",     emoji: "🛋️", room: "🛋️", bg: "#bfdbfe" },
  winddown:  { label: "winding down", emoji: "🛁", room: "🌙", bg: "#ddd6fe" },
};

export const clockLabel = (hour: number): string => {
  const day = Math.floor(hour / 24) + 1;
  const h = hour % 24;
  return `Day ${day} · ${String(h).padStart(2, "0")}:00`;
};
