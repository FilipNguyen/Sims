import { NextResponse } from "next/server";
import { z } from "zod";
import { generateAgents } from "@/lib/agents";
import { controlNotification, variantNotification } from "@/lib/notify";
import { writeNotification, writeFollowup, llmAvailable, llmModel } from "@/lib/llm";
import { recallLessons, memoryAvailable } from "@/lib/memory";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const Body = z.object({
  scenario: z.string().min(1).default("wellness chatbot"),
  seed: z.number().int().min(0).default(0),
});

// the vivid, demo-worthy situations to showcase the personalization
const VIVID = ["breakup", "grief_pet", "panic_interview", "saturn_return", "lonely_move", "low_mood", "big_decision", "mercury_retro"];
const hourLabel = (h: number) => `${((h + 11) % 12) + 1}${h < 12 ? "am" : "pm"}`;

/**
 * The interactive "design the notification" step: spin up one real agent and show
 * the generic blast vs. the contextual, well-timed, AI-written notification (+ the
 * timed follow-up) — live, before committing to a full A/B run.
 */
export async function POST(req: Request) {
  const { scenario, seed } = Body.parse(await req.json().catch(() => ({})));
  // salt the scenario so "try another user" yields a different cohort + pick
  const agents = generateAgents(12, seed ? `${scenario}#${seed}` : scenario);
  const vivid = agents.filter((a) => VIVID.includes(a.situationKey));
  const pool = vivid.length ? vivid : agents;
  const pick = pool[seed % pool.length];

  const control = controlNotification(pick);
  const variant = variantNotification(pick);
  // operational memory: recall what's re-engaged similar people in past runs/sessions (Mubit)
  const lessons = await recallLessons(`What notification copy and timing re-engages someone ${pick.label.toLowerCase()} (${pick.topic})?`);
  const [aiBody, aiFollow] = llmAvailable()
    ? await Promise.all([writeNotification(pick, lessons), writeFollowup(pick)])
    : [null, null];

  const p = pick.profile;
  return NextResponse.json({
    llm: llmAvailable(),
    model: llmModel(),
    memory: { available: memoryAvailable(), recalled: lessons.length },
    agent: {
      name: pick.name, age: pick.age, topic: pick.topic, label: pick.label, chatLine: pick.chatLine,
      livesIn: p.livesIn, occupation: p.occupation, sign: p.sign,
      relationship: p.relationship, bestFriend: p.bestFriend, family: p.family,
      savedFacts: p.savedFacts, usagePattern: pick.usagePattern,
      monthsOnApp: p.monthsOnApp, messagesSaved: p.messagesSaved,
    },
    control: { body: control.body, hourLabel: hourLabel(control.hourLocal) },
    variant: { body: aiBody ?? variant.body, hourLabel: hourLabel(variant.hourLocal), aiWritten: !!aiBody },
    followup: { body: aiFollow ?? `${pick.name}, how are you feeling after earlier? I'm still here whenever you want to talk. 💬`, hourLabel: hourLabel(21), aiWritten: !!aiFollow },
  });
}
