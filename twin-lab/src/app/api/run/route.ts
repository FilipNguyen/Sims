import { NextResponse } from "next/server";
import { z } from "zod";
import { generateAgents } from "@/lib/agents";
import { runTest } from "@/lib/sim";
import { saveRun, loadRun } from "@/lib/store";
import { writeNotification, llmAvailable } from "@/lib/llm";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const Body = z.object({
  scenario: z.string().min(1).default("wellness chatbot"),
  agentCount: z.number().int().min(10).max(300).default(50),
  hours: z.number().int().min(24).max(72).default(48),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { scenario, agentCount, hours } = parsed.data;
  const agents = generateAgents(agentCount, scenario);
  const out = runTest(scenario, agents, hours, "run");

  // If a cloud key is set, let the LLM write the example notifications live from each
  // agent's full profile — "dynamic notification with embedded intelligence."
  if (llmAvailable()) {
    await Promise.all(out.result.examples.map(async (ex) => {
      const agent = agents.find((a) => a.id === ex.id);
      if (!agent) return;
      const text = await writeNotification(agent);
      if (text) { ex.variant = { ...ex.variant, body: text }; ex.aiWritten = true; }
    }));
  }

  saveRun({ result: out.result, viz: out.viz, agents });
  return NextResponse.json({ ...out, agents });
}

export async function GET() {
  return NextResponse.json(loadRun() ?? { result: null });
}
