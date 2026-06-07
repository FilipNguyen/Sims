import { generateAgents } from "../src/lib/agents";
import { runTest } from "../src/lib/sim";

const pct = (x: number) => (x * 100).toFixed(0) + "%";
const agents = generateAgents(50, process.env.SCENARIO ?? "wellness + mental health + astrology chatbot");
const { result } = runTest("demo", agents, 48, "run");

console.log(`Winner: ${result.winner.toUpperCase()}  (p=${result.pValueReengage.toFixed(4)}, ${result.agentCount} agents, ${result.hours}h)\n`);
console.log(`Re-engagement        variant ${pct(result.variant.reEngageRate)}  vs control ${pct(result.control.reEngageRate)}   (+${result.reEngageLiftPct.toFixed(0)}%)`);
console.log(`Right-time delivery  variant ${pct(result.variant.rightTimeRate)}  vs control ${pct(result.control.rightTimeRate)}`);
console.log(`Conversations/user   variant ${result.variant.conversationsPerUser.toFixed(2)}  vs control ${result.control.conversationsPerUser.toFixed(2)}`);
console.log(`Sessions/user        variant ${result.variant.sessionsPerUser.toFixed(2)}  vs control ${result.control.sessionsPerUser.toFixed(2)}`);
console.log("\nExample contextual notifications:");
for (const ex of result.examples) console.log(`  • ${ex.name} (${ex.label}):\n    "${ex.variant.body}"`);
