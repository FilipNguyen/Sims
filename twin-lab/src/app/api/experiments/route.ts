import { NextResponse } from "next/server";
import { z } from "zod";
import { getCohort } from "@/lib/store";
import { makeStrategy } from "@/lib/strategies";
import { runExperiment } from "@/lib/experiment";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const Spec = z.object({
  tone: z.enum(["warm", "coach", "clinical", "playful", "stoic", "cheerleader"]),
  timingPolicy: z.enum(["fixed_morning", "fixed_evening", "active_window", "predicted_peak"]),
  cadenceDays: z.number().int().min(1).max(4),
  personalizationDepth: z.union([z.literal(0), z.literal(1), z.literal(2)]),
  label: z.string().optional(),
});
const Body = z.object({
  variants: z.array(Spec).min(2).max(4),
  days: z.number().int().min(7).max(60).default(30),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  const cohort = getCohort();
  if (cohort.length === 0) return NextResponse.json({ error: "No cohort. Generate one first." }, { status: 400 });

  const strategies = parsed.data.variants.map((v, i) =>
    makeStrategy({ ...v, label: v.label ?? (i === 0 ? "Control" : `Variant ${String.fromCharCode(65 + i)}`) }),
  );
  const result = runExperiment(cohort, strategies, parsed.data.days, "exp1");
  return NextResponse.json({ result });
}
