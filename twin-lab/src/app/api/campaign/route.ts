import { NextResponse } from "next/server";
import { z } from "zod";
import { getCohort, getCampaign, setCampaign } from "@/lib/store";
import { newCampaign, runGeneration } from "@/lib/campaign";
import { SEED_STRATEGIES } from "@/lib/strategies";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  return NextResponse.json({ state: getCampaign() });
}

const Body = z.object({ action: z.enum(["start", "tick"]), days: z.number().int().min(7).max(60).default(30) });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  if (parsed.data.action === "start") {
    const state = newCampaign("c1", SEED_STRATEGIES);
    setCampaign(state);
    return NextResponse.json({ state });
  }

  const cohort = getCohort();
  if (cohort.length === 0) return NextResponse.json({ error: "No cohort. Generate one first." }, { status: 400 });
  const current = getCampaign() ?? newCampaign("c1", SEED_STRATEGIES);
  const { state, outcome } = runGeneration(current, cohort, parsed.data.days, "campaign");
  setCampaign(state);
  return NextResponse.json({ state, outcome });
}
