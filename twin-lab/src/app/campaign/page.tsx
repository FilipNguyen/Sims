"use client";
import { useEffect, useRef, useState } from "react";
import type { CampaignState } from "@/lib/types";
import { ImprovementChart } from "@/components/charts";
import { StatCard, Card, CardHeader, CardTitle, CardBody, Button } from "@/components/ui";

export default function CampaignPage() {
  const [state, setState] = useState<CampaignState | null>(null);
  const [auto, setAuto] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { fetch("/api/campaign").then((r) => r.json()).then((j) => setState(j.state)); }, []);

  async function post(action: "start" | "tick") {
    const r = await fetch("/api/campaign", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action }) });
    const j = await r.json();
    if (j.state) setState(j.state);
    return j.state as CampaignState | undefined;
  }

  useEffect(() => {
    if (!auto) { if (timer.current) clearTimeout(timer.current); return; }
    let cancelled = false;
    const loop = async () => {
      const s = await post("tick");
      if (cancelled || !s || s.generation >= 60) { setAuto(false); return; }
      timer.current = setTimeout(loop, 1100);
    };
    loop();
    return () => { cancelled = true; if (timer.current) clearTimeout(timer.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auto]);

  const best = state?.history.reduce((m, h) => Math.max(m, h.bestScore), 0) ?? 0;
  const firstBest = state?.history[0]?.bestScore ?? 0;
  const lift = firstBest > 0 ? ((best - firstBest) / firstBest) * 100 : 0;

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="outline" onClick={() => post("start")}>Reset campaign</Button>
        <Button onClick={() => post("tick")} disabled={auto}>Run one generation</Button>
        <Button variant={auto ? "danger" : "primary"} onClick={() => setAuto((x) => !x)}>{auto ? "Stop overnight run" : "Run overnight (auto)"}</Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Generation" value={state?.generation ?? 0} />
        <StatCard label="Best score" value={best.toFixed(3)} />
        <StatCard label="Compounded lift" value={`${lift.toFixed(1)}%`} accent="up" hint="vs first generation" />
        <StatCard label="Population" value={state?.strategies.length ?? 0} />
      </div>

      <Card>
        <CardHeader><CardTitle>Best composite score by generation</CardTitle></CardHeader>
        <CardBody>{state && state.history.length > 0 ? <ImprovementChart history={state.history} /> : <p className="py-12 text-center text-sm text-neutral-400">Run a generation to begin.</p>}</CardBody>
      </Card>

      <Card>
        <CardBody className="pt-4">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-neutral-200 text-left text-xs uppercase tracking-wide text-neutral-400"><th className="py-2">Gen</th><th>Champion</th><th>Best score</th></tr></thead>
            <tbody>
              {[...(state?.history ?? [])].reverse().map((h) => (
                <tr key={h.generation} className="border-b border-neutral-100">
                  <td className="py-2 tnum text-neutral-600">{h.generation}</td>
                  <td className="font-medium text-neutral-800">{h.bestLabel}</td>
                  <td className="tnum">{h.bestScore.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardBody>
      </Card>
    </main>
  );
}
