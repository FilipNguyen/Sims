import { NextResponse } from "next/server";
import { z } from "zod";
import { getCohort } from "@/lib/store";
import { makeStrategy } from "@/lib/strategies";
import { generateNotification } from "@/lib/notification";
import { getProvider } from "@/lib/llm";

export const dynamic = "force-dynamic";

const Body = z.object({
  twinId: z.string().optional(),
  tone: z.enum(["warm", "coach", "clinical", "playful", "stoic", "cheerleader"]).default("warm"),
  timingPolicy: z.enum(["fixed_morning", "fixed_evening", "active_window", "predicted_peak"]).default("predicted_peak"),
  cadenceDays: z.number().int().min(1).max(4).default(2),
  personalizationDepth: z.union([z.literal(0), z.literal(1), z.literal(2)]).default(2),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const cohort = getCohort();
  if (cohort.length === 0) return NextResponse.json({ error: "No cohort. Generate one first." }, { status: 400 });

  const { twinId, ...spec } = parsed.data;
  const twin = cohort.find((t) => t.id === twinId) ?? cohort[0];
  const strategy = makeStrategy(spec);
  const provider = getProvider();
  const notification = await generateNotification(twin, strategy, provider);
  const reaction = await provider.reactInCharacter({ twin, title: notification.title, body: notification.body });
  return NextResponse.json({ twin, strategy, notification, reaction, mode: provider.mode });
}
