import { NextResponse } from "next/server";
import { z } from "zod";
import { generateAgents } from "@/lib/agents";
import { runTest } from "@/lib/sim";
import { saveRun, loadRun } from "@/lib/store";
import { writeNotification, llmAvailable } from "@/lib/llm";
import { recallLessons, rememberLessons, memoryAvailable } from "@/lib/memory";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const pctI = (x: number) => Math.round(x * 100);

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

  // If a cloud key is set, let the LLM write the example notifications live from each agent's full
  // profile — informed by lessons Mubit recalled from past runs (operational memory).
  if (llmAvailable()) {
    await Promise.all(out.result.examples.map(async (ex) => {
      const agent = agents.find((a) => a.id === ex.id);
      if (!agent) return;
      const lessons = await recallLessons(`What notification re-engages someone ${agent.label.toLowerCase()} (${agent.topic})?`);
      const text = await writeNotification(agent, lessons);
      if (text) { ex.variant = { ...ex.variant, body: text }; ex.aiWritten = true; }
    }));
  }

  // Remember what this run taught us, as global lessons recalled by future runs/sessions (Mubit).
  const r = out.result;
  const lessons = [
    `Across ${r.agentCount} users over ${r.hours}h, contextual + well-timed notifications re-engaged ${pctI(r.variant.reEngageRate)}% vs ${pctI(r.control.reEngageRate)}% for generic 9am pings (right-time delivery ${pctI(r.variant.rightTimeRate)}% vs ${pctI(r.control.rightTimeRate)}%). Send around each user's active hour, not a fixed 9am.`,
    ...r.examples.filter((e) => e.variantReplied && e.aiWritten).slice(0, 3).map(
      (e) => `For someone ${e.label.toLowerCase()} (${e.topic}), this contextual notification landed and got a reply: "${e.variant.body}". Generic 9am reminders were ignored.`,
    ),
  ];
  const remembered = await rememberLessons(lessons, `run-${Date.now()}`);

  saveRun({ result: out.result, viz: out.viz, agents });
  return NextResponse.json({ ...out, agents, memory: { available: memoryAvailable(), remembered } });
}

export async function GET() {
  return NextResponse.json(loadRun() ?? { result: null });
}
