import { generateCohort, describeTwin } from "../src/lib/generator";
import { SEED_STRATEGIES } from "../src/lib/strategies";
import { runExperiment } from "../src/lib/experiment";
import { newCampaign, runGeneration } from "../src/lib/campaign";

const pct = (x: number) => (x * 100).toFixed(1) + "%";
const cohort = generateCohort(2000, "demo");

console.log("=== Sample digital twin (granular personality) ===");
console.log("  " + describeTwin(cohort[0]) + "\n");

console.log("=== A/B test over 30 simulated days (2,000 twins) ===");
const r = runExperiment(cohort, SEED_STRATEGIES, 30, "demo");
for (const v of r.variants) {
  console.log(
    `  ${v.label.padEnd(10)} D1 ${pct(v.d1Retention)}  D7 ${pct(v.d7Retention)}  D30 ${pct(v.d30Retention)}` +
    `  churn ${pct(v.churnRate)}  sessions ${v.avgSessionsPerUser.toFixed(1)}  eng ${v.avgEngagementMinutes.toFixed(0)}m  score ${v.compositeScore.toFixed(3)}`,
  );
}
console.log(`  -> winner ${r.winner?.label}, D30 lift ${(r.liftPct ?? 0).toFixed(1)}%, p=${(r.pValueD30 ?? 1).toFixed(4)} ${r.significant ? "(significant)" : ""}\n`);

console.log("=== Self-improving campaign (8 generations) ===");
let state = newCampaign("demo", SEED_STRATEGIES);
for (let i = 0; i < 8; i++) {
  const out = runGeneration(state, cohort, 30, "demo");
  state = out.state;
  console.log(`  gen ${out.outcome.generation}: best ${out.outcome.bestLabel.padEnd(26)} score ${out.outcome.bestScore.toFixed(3)}`);
}
const champ = state.strategies.find((s) => s.label === "Champion") ?? state.strategies[0];
console.log(`\n  Evolved champion: tone=${champ.tone} timing=${champ.timingPolicy} cadence=${champ.cadenceDays}d depth=${champ.personalizationDepth}`);
