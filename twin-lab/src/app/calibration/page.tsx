"use client";
import { useEffect, useState } from "react";
import { GapChart } from "@/components/charts";
import { StatCard, Card, CardHeader, CardTitle, CardBody, Button } from "@/components/ui";
import { pct } from "@/lib/ui";

interface Payload {
  state: { samples: number; calibrationFactor: number; gapHistory: { samples: number; gap: number }[] };
  simValue: number | null;
  calibratedValue?: number;
  realMean?: number;
  uncalibratedGap?: number;
}

export default function CalibrationPage() {
  const [p, setP] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(false);

  const load = () => fetch("/api/calibration").then((r) => r.json()).then(setP);
  useEffect(() => { load(); }, []);

  async function post(action: "sample" | "reset") {
    setLoading(true);
    await fetch("/api/calibration", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) });
    await load();
    setLoading(false);
  }

  const data = (p?.state.gapHistory ?? []).map((g) => ({
    samples: g.samples,
    calibrated: Number(g.gap.toFixed(4)),
    uncalibrated: Number((p?.uncalibratedGap ?? 0).toFixed(4)),
  }));

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <p className="max-w-3xl text-sm text-neutral-600">
        Each batch runs a small “real-user” test (40 users). The lab learns a correction factor and its
        prediction gap shrinks — the simulator earns trust as real data compounds. (Reality is modeled here since
        we have no real users; in production this is a holdout.)
      </p>
      <div className="flex gap-2">
        <Button onClick={() => post("sample")} disabled={loading}>Run a real-user test batch (+40)</Button>
        <Button variant="outline" onClick={() => post("reset")} disabled={loading}>Reset</Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Sim prediction (D30)" value={p?.simValue != null ? pct(p.simValue) : "—"} />
        <StatCard label="Learned factor" value={p?.state.calibrationFactor.toFixed(3) ?? "1.000"} />
        <StatCard label="Calibrated" value={p?.calibratedValue != null ? pct(p.calibratedValue) : "—"} accent="up" />
        <StatCard label="Real (so far)" value={p?.realMean != null ? pct(p.realMean) : "—"} hint={`${p?.state.samples ?? 0} batches`} />
      </div>

      <Card>
        <CardHeader><CardTitle>Prediction gap vs real (lower is better)</CardTitle></CardHeader>
        <CardBody>{data.length > 0 ? <GapChart data={data} /> : <p className="py-12 text-center text-sm text-neutral-400">Run a test batch to begin.</p>}</CardBody>
      </Card>
    </main>
  );
}
