import type { Strategy, VariantResult, Tone, TimingPolicy } from "./types";
import { makeStrategy, type StrategySpec } from "./strategies";
import { seededRng, pick } from "./rng";

const TONES: Tone[] = ["warm", "coach", "clinical", "playful", "stoic", "cheerleader"];
const TIMINGS: TimingPolicy[] = ["fixed_morning", "fixed_evening", "active_window", "predicted_peak"];
const CADENCES = [1, 2, 3, 4];
const DEPTHS: (0 | 1 | 2)[] = [0, 1, 2];

type Genome = Pick<StrategySpec, "tone" | "timingPolicy" | "cadenceDays" | "personalizationDepth" | "maxLength">;

function genomeOf(s: Strategy): Genome {
  return { tone: s.tone, timingPolicy: s.timingPolicy, cadenceDays: s.cadenceDays, personalizationDepth: s.personalizationDepth, maxLength: s.maxLength };
}

function mutate(s: Strategy, rng: () => number, generation: number, label: string): Strategy {
  const g = genomeOf(s);
  const gene = Math.floor(rng() * 4);
  if (gene === 0) { let v = pick(rng, TONES); while (v === g.tone) v = pick(rng, TONES); g.tone = v; }
  else if (gene === 1) { let v = pick(rng, TIMINGS); while (v === g.timingPolicy) v = pick(rng, TIMINGS); g.timingPolicy = v; }
  else if (gene === 2) { let v = pick(rng, CADENCES); while (v === g.cadenceDays) v = pick(rng, CADENCES); g.cadenceDays = v; }
  else { let v = pick(rng, DEPTHS); while (v === g.personalizationDepth) v = pick(rng, DEPTHS); g.personalizationDepth = v; }
  return makeStrategy({ ...g, generation, parentId: s.id, label });
}

function crossover(a: Strategy, b: Strategy, rng: () => number, generation: number): Strategy {
  return makeStrategy({
    tone: rng() < 0.5 ? a.tone : b.tone,
    timingPolicy: rng() < 0.5 ? a.timingPolicy : b.timingPolicy,
    cadenceDays: rng() < 0.5 ? a.cadenceDays : b.cadenceDays,
    personalizationDepth: rng() < 0.5 ? a.personalizationDepth : b.personalizationDepth,
    maxLength: a.maxLength,
    generation, parentId: a.id, label: "Crossover",
  });
}

function randomGenome(rng: () => number, generation: number, label: string): Strategy {
  return makeStrategy({ tone: pick(rng, TONES), timingPolicy: pick(rng, TIMINGS), cadenceDays: pick(rng, CADENCES), personalizationDepth: pick(rng, DEPTHS), generation, label });
}

export function proposeNextGeneration(
  parents: Strategy[], results: VariantResult[], generation: number, salt: string,
): Strategy[] {
  const score = new Map(results.map((r) => [r.strategyId, r.compositeScore]));
  const ranked = [...parents].sort((a, b) => (score.get(b.id) ?? 0) - (score.get(a.id) ?? 0));
  const rng = seededRng(salt, generation);
  const elite = ranked[0];

  const candidates: Strategy[] = [
    makeStrategy({ ...genomeOf(elite), generation, parentId: elite.id, label: "Champion" }),
    mutate(elite, rng, generation, "Mutant"),
  ];
  if (ranked.length >= 2) candidates.push(crossover(ranked[0], ranked[1], rng, generation));
  candidates.push(randomGenome(rng, generation, "Explorer"));

  const seen = new Set<string>();
  const out: Strategy[] = [];
  for (const c of candidates) if (!seen.has(c.id)) { seen.add(c.id); out.push(c); }
  while (out.length < 2) {
    const e = randomGenome(rng, generation, "Explorer");
    if (!seen.has(e.id)) { seen.add(e.id); out.push(e); }
  }
  return out;
}
