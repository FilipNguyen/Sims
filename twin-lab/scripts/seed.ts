import { mkdirSync, writeFileSync } from "node:fs";
import { generateCohort, describeTwin } from "../src/lib/generator";

const size = Number(process.env.COHORT ?? 1000);
const seed = process.env.SEED ?? "demo";

const cohort = generateCohort(size, seed);
mkdirSync("data", { recursive: true });
writeFileSync("data/cohort.json", JSON.stringify(cohort));
writeFileSync("data/cohort.sample.json", JSON.stringify(cohort.slice(0, 3), null, 2));

console.log(`Generated ${size} twins → data/cohort.json (seed="${seed}")`);
console.log("Sample twin:\n  " + describeTwin(cohort[0]));
