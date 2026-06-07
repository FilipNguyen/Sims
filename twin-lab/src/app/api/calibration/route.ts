import { NextResponse } from "next/server";
import { z } from "zod";
import { getCohort, getReals, setReals } from "@/lib/store";
import { runExperiment } from "@/lib/experiment";
import { SEED_STRATEGIES } from "@/lib/strategies";
import { drawRealSample, fitCalibration, trueRateFor } from "@/lib/calibration";
import { mean } from "@/lib/stats";

export const dynamic = "force-dynamic";

/** Sim quantity to calibrate: Variant B's D30 retention over the current cohort. */
function simValueFor(): number | null {
  const cohort = getCohort();
  if (cohort.length === 0) return null;
  const result = runExperiment(cohort, [SEED_STRATEGIES[1], SEED_STRATEGIES[0]], 30, "calib");
  return result.variants.find((v) => v.strategyId === SEED_STRATEGIES[1].id)!.d30Retention;
}

function payload(sim: number, reals: number[]) {
  const state = fitCalibration(sim, reals);
  return {
    state,
    simValue: sim,
    calibratedValue: sim * state.calibrationFactor,
    realMean: reals.length ? mean(reals) : 0,
    trueRate: trueRateFor(sim),
    uncalibratedGap: Math.abs(sim - trueRateFor(sim)),
  };
}

export async function GET() {
  const sim = simValueFor();
  if (sim === null) return NextResponse.json({ state: { samples: 0, calibrationFactor: 1, gapHistory: [] }, simValue: null });
  return NextResponse.json(payload(sim, getReals()));
}

const Body = z.object({ action: z.enum(["sample", "reset"]) });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });

  if (parsed.data.action === "reset") {
    setReals([]);
    return NextResponse.json({ ok: true });
  }

  const sim = simValueFor();
  if (sim === null) return NextResponse.json({ error: "No cohort. Generate one first." }, { status: 400 });
  const reals = getReals();
  reals.push(drawRealSample(sim, 40, `real_${reals.length}`));
  setReals(reals);
  return NextResponse.json(payload(sim, reals));
}
