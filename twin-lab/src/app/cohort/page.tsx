"use client";
import { useEffect, useState } from "react";
import type { Twin } from "@/lib/types";
import { countBy, histogram } from "@/lib/aggregate";
import { DistributionChart } from "@/components/charts";
import { StatCard, Card, CardHeader, CardTitle, CardBody, Button, Field, Select } from "@/components/ui";

const cat = (twins: Twin[], f: (t: Twin) => string) => countBy(twins, f).map((b) => ({ label: b.key.replace(/_/g, " "), count: b.count }));

export default function CohortPage() {
  const [twins, setTwins] = useState<Twin[]>([]);
  const [size, setSize] = useState(1000);
  const [seed, setSeed] = useState("demo");
  const [loading, setLoading] = useState(false);

  const load = () => fetch("/api/cohort").then((r) => r.json()).then((j) => setTwins(j.twins ?? []));
  useEffect(() => { load(); }, []);

  async function generate() {
    setLoading(true);
    await fetch("/api/cohort", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ size, seed }) });
    await load();
    setLoading(false);
  }

  const avgAge = twins.length ? Math.round(twins.reduce((s, t) => s + t.age, 0) / twins.length) : 0;
  const premium = twins.filter((t) => t.usage.plan === "premium").length;

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <div className="flex flex-wrap items-end gap-3">
        <Field label="Cohort size"><Select value={String(size)} onChange={(e) => setSize(Number(e.target.value))} className="w-28">{[200, 500, 1000, 2000].map((n) => <option key={n} value={n}>{n}</option>)}</Select></Field>
        <Field label="Seed"><input value={seed} onChange={(e) => setSeed(e.target.value)} className="h-9 w-40 rounded-md border border-neutral-300 px-2 text-sm" /></Field>
        <Button onClick={generate} disabled={loading}>{loading ? "Generating…" : "Generate cohort"}</Button>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatCard label="Twins" value={twins.length} />
        <StatCard label="Avg age" value={avgAge} />
        <StatCard label="Nationalities" value={new Set(twins.map((t) => t.nationality)).size} />
        <StatCard label="Premium" value={twins.length ? `${Math.round((premium / twins.length) * 100)}%` : "—"} />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Card><CardHeader><CardTitle>Age</CardTitle></CardHeader><CardBody><DistributionChart data={histogram(twins.map((t) => t.age), 16, 80, 8)} /></CardBody></Card>
        <Card><CardHeader><CardTitle>Motivation</CardTitle></CardHeader><CardBody><DistributionChart data={cat(twins, (t) => t.primaryMotivation)} color="#16a34a" /></CardBody></Card>
        <Card><CardHeader><CardTitle>Emotional state</CardTitle></CardHeader><CardBody><DistributionChart data={cat(twins, (t) => t.emotionalState)} color="#e8590c" /></CardBody></Card>
        <Card><CardHeader><CardTitle>Life context</CardTitle></CardHeader><CardBody><DistributionChart data={cat(twins, (t) => t.lifeContext)} color="#9333ea" /></CardBody></Card>
        <Card><CardHeader><CardTitle>Preferred tone</CardTitle></CardHeader><CardBody><DistributionChart data={cat(twins, (t) => t.preferredTone)} color="#0891b2" /></CardBody></Card>
        <Card><CardHeader><CardTitle>Nationality</CardTitle></CardHeader><CardBody><DistributionChart data={cat(twins, (t) => t.nationality)} /></CardBody></Card>
      </div>
    </main>
  );
}
