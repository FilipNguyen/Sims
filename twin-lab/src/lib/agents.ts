import type { Agent, UsagePattern } from "./types";
import { SITUATIONS } from "./situations";
import { seededRng, pick, noise, clamp01, hashSeed } from "./rng";
import { buildProfile, buildConversation } from "./profile";

const NAMES = [
  "Maya", "Sam", "Lena", "Theo", "Aisha", "Noah", "Priya", "Marcus", "Elena", "Jay",
  "Sofia", "Daniel", "Nina", "Omar", "Grace", "Leo", "Hana", "Ravi", "Chloe", "Ben",
  "Zara", "Kai", "Ivy", "Tom", "Mara", "Felix", "Nadia", "Eli", "Rosa", "Dev",
];

const PATTERNS: UsagePattern[] = ["morning", "midday", "evening", "late_night"];

/** Generate N agents deterministically. The scenario text seeds the cohort. */
export function generateAgents(n: number, scenario: string): Agent[] {
  const seed = String(hashSeed(scenario));
  const out: Agent[] = [];
  for (let i = 0; i < n; i++) {
    const rng = seededRng(seed, i);
    const s = pick(rng, SITUATIONS);
    const base = {
      id: `a_${i}`,
      name: pick(rng, NAMES),
      age: 18 + Math.floor(rng() * 45),
      topic: s.topic,
      situationKey: s.key,
      label: s.label,
      chatLine: s.chatLine,
      usagePattern: pick(rng, PATTERNS),
      baseEngagement: clamp01(0.42 + noise(rng, 0.24)),
      churnRisk: clamp01(0.45 + noise(rng, 0.24)),
      opennessToHelp: clamp01(0.55 + noise(rng, 0.24)),
    };
    const profile = buildProfile(base, rng);
    out.push({ ...base, profile, conversation: buildConversation(base, profile, rng) });
  }
  return out;
}
