"use client";
import { useState } from "react";
import type { ExperimentResult } from "@/lib/types";
import { VariantTable } from "@/components/variant-table";
import { RetentionCurveChart } from "@/components/charts";
import { StatCard, Card, CardHeader, CardTitle, CardBody, Button, Select, Field } from "@/components/ui";
import { pct } from "@/lib/ui";

const TONES = ["warm", "coach", "clinical", "playful", "stoic", "cheerleader"];
const TIMINGS = ["fixed_morning", "fixed_evening", "active_window", "predicted_peak"];
type Spec = { tone: string; timingPolicy: string; cadenceDays: number; personalizationDepth: number };

function VariantEditor({ title, spec, onChange }: { title: string; spec: Spec; onChange: (s: Spec) => void }) {
  return (
    <Card>
      <CardHeader><CardTitle>{title}</CardTitle></CardHeader>
      <CardBody className="flex flex-wrap gap-3">
        <Field label="Tone"><Select value={spec.tone} onChange={(e) => onChange({ ...spec, tone: e.target.value })}>{TONES.map((t) => <option key={t} value={t}>{t}</option>)}</Select></Field>
        <Field label="Timing"><Select value={spec.timingPolicy} onChange={(e) => onChange({ ...spec, timingPolicy: e.target.value })}>{TIMINGS.map((t) => <option key={t} value={t}>{t.replace(/_/g, " ")}</option>)}</Select></Field>
        <Field label="Cadence"><Select value={String(spec.cadenceDays)} onChange={(e) => onChange({ ...spec, cadenceDays: Number(e.target.value) })}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>every {n}d</option>)}</Select></Field>
        <Field label="Depth"><Select value={String(spec.personalizationDepth)} onChange={(e) => onChange({ ...spec, personalizationDepth: Number(e.target.value) })}><option value="0">0</option><option value="1">1</option><option value="2">2</option></Select></Field>
      </CardBody>
    </Card>
  );
}

export default function ExperimentsPage() {
  const [a, setA] = useState<Spec>({ tone: "warm", timingPolicy: "fixed_morning", cadenceDays: 1, personalizationDepth: 1 });
  const [b, setB] = useState<Spec>({ tone: "coach", timingPolicy: "predicted_peak", cadenceDays: 2, personalizationDepth: 2 });
  const [result, setResult] = useState<ExperimentResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    setLoading(true); setError("");
    const r = await fetch("/api/experiments", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ variants: [a, b], days: 30 }) });
    const j = await r.json();
    if (j.error) setError("Generate a cohort first (Cohort tab).");
    else setResult(j.result);
    setLoading(false);
  }

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="grid gap-3 md:grid-cols-2">
        <VariantEditor title="Control (A)" spec={a} onChange={setA} />
        <VariantEditor title="Variant (B)" spec={b} onChange={setB} />
      </div>
      <Button onClick={run} disabled={loading}>{loading ? "Simulating 30 days…" : "Run A/B on the cohort"}</Button>
      {error && <p className="text-sm text-rose-600">{error}</p>}

      {result && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <StatCard label="Winner" value={result.winner?.label ?? "—"} />
            <StatCard label="D30 retention lift" value={`${(result.liftPct ?? 0).toFixed(1)}%`} accent="up" />
            <StatCard label="p-value (D30)" value={(result.pValueD30 ?? 1).toFixed(4)} hint={result.significant ? "significant" : "not significant"} />
            <StatCard label="Cohort tested" value={result.variants.reduce((s, v) => s + v.n, 0)} />
          </div>
          <Card>
            <CardHeader><CardTitle>Retention curve (% active by day)</CardTitle></CardHeader>
            <CardBody><RetentionCurveChart data={result.retentionCurve} variants={result.variants} /></CardBody>
          </Card>
          <Card><CardBody className="pt-4"><VariantTable variants={result.variants} winnerId={result.winner?.strategyId} /></CardBody></Card>
        </div>
      )}
    </main>
  );
}
