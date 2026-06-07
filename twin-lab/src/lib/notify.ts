import type { Agent, Notification, UsagePattern } from "./types";
import { getSituation } from "./situations";
import { hashSeed } from "./rng";

export const PATTERN_HOUR: Record<UsagePattern, number> = {
  morning: 8,
  midday: 13,
  evening: 20,
  late_night: 23,
};

// Generic, scheduled — sent to everyone at the same fixed hour.
const GENERIC = [
  { title: "Daily check-in ✨", body: "Time for your daily check-in! Don't forget to log in today." },
  { title: "Keep your streak 🔥", body: "You haven't opened the app yet today — keep your streak alive!" },
  { title: "We miss you 👋", body: "It's been a while! Come back and continue your journey." },
];

export function controlNotification(agent: Agent): Notification {
  const g = GENERIC[hashSeed(agent.id) % GENERIC.length];
  return { arm: "control", title: g.title, body: g.body, hourLocal: 9, contextual: false };
}

/** Contextual + well-timed: references the user's situation, sent at their reachable hour. */
export function variantNotification(agent: Agent): Notification {
  const s = getSituation(agent.situationKey);
  return {
    arm: "variant",
    title: "Checking in 💬",
    body: s.nudge(agent.name),
    hourLocal: PATTERN_HOUR[agent.usagePattern],
    contextual: true,
  };
}
