import { NextResponse } from "next/server";
import { z } from "zod";
import { generateAgents } from "@/lib/agents";
import { runTest } from "@/lib/sim";
import { saveRun, loadRun } from "@/lib/store";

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
  saveRun({ result: out.result, viz: out.viz, agents });
  return NextResponse.json({ ...out, agents });
}

export async function GET() {
  return NextResponse.json(loadRun() ?? { result: null });
}
