import { generateAgents } from "../src/lib/agents";
import { runTest } from "../src/lib/sim";

const pct = (x: number) => (x * 100).toFixed(0) + "%";
const agents = generateAgents(50, process.env.SCENARIO ?? "wellness + mental health + astrology chatbot");
const { result } = runTest("demo", agents, 21, "run");

console.log(`Winner: ${result.winner.toUpperCase()}  (p=${result.pValueRetention.toFixed(4)}, ${result.agentCount} agents, ${result.days} days)\n`);
console.log(`Retention            variant ${pct(result.variant.retention)}  vs control ${pct(result.control.retention)}   (+${result.retentionLiftPct.toFixed(0)}%)`);
console.log(`Return rate          variant ${pct(result.variant.returnRate)}  vs control ${pct(result.control.returnRate)}`);
console.log(`Conversations/user   variant ${result.variant.conversationsPerUser.toFixed(2)}  vs control ${result.control.conversationsPerUser.toFixed(2)}`);
console.log(`Open rate            variant ${pct(result.variant.openRate)}  vs control ${pct(result.control.openRate)}`);
console.log("\nExample contextual notifications:");
for (const ex of result.examples) console.log(`  • ${ex.name} (${ex.label}):\n    "${ex.variant.body}"`);
