"use client";
import { useEffect, useState } from "react";
import type { Twin, Notification, Strategy } from "@/lib/types";
import { TwinCard } from "@/components/twin-card";
import { Card, CardHeader, CardTitle, CardBody, Button, Select, Field, Badge } from "@/components/ui";

const TONES = ["warm", "coach", "clinical", "playful", "stoic", "cheerleader"];
const TIMINGS = ["fixed_morning", "fixed_evening", "active_window", "predicted_peak"];

interface Result {
  twin: Twin;
  strategy: Strategy;
  notification: Notification;
  reaction: { opened: boolean; sentiment: number; reasoning: string };
  mode: string;
}

export default function NotificationsPage() {
  const [cohort, setCohort] = useState<Twin[]>([]);
  const [twinId, setTwinId] = useState("");
  const [tone, setTone] = useState("warm");
  const [timingPolicy, setTimingPolicy] = useState("predicted_peak");
  const [cadenceDays, setCadenceDays] = useState(2);
  const [depth, setDepth] = useState(2);
  const [result, setResult] = useState<Result | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/cohort").then((r) => r.json()).then((j) => {
      setCohort(j.twins ?? []);
      if (j.twins?.[0]) setTwinId(j.twins[0].id);
    });
  }, []);

  async function generate() {
    setLoading(true);
    const r = await fetch("/api/notifications", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ twinId, tone, timingPolicy, cadenceDays, personalizationDepth: depth }),
    });
    setResult(await r.json());
    setLoading(false);
  }

  const selected = cohort.find((t) => t.id === twinId);

  return (
    <main className="mx-auto grid max-w-6xl gap-6 p-6 md:grid-cols-2">
      <div className="space-y-4">
        <Select value={twinId} onChange={(e) => setTwinId(e.target.value)} className="w-full">
          {cohort.slice(0, 80).map((t) => <option key={t.id} value={t.id}>{t.id} · {t.emotionalState} · {t.lifeContext.replace("_", " ")}</option>)}
        </Select>
        {selected && <TwinCard twin={selected} />}
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader><CardTitle>Strategy</CardTitle></CardHeader>
          <CardBody className="flex flex-wrap gap-3">
            <Field label="Tone"><Select value={tone} onChange={(e) => setTone(e.target.value)}>{TONES.map((t) => <option key={t} value={t}>{t}</option>)}</Select></Field>
            <Field label="Timing"><Select value={timingPolicy} onChange={(e) => setTimingPolicy(e.target.value)}>{TIMINGS.map((t) => <option key={t} value={t}>{t.replace(/_/g, " ")}</option>)}</Select></Field>
            <Field label="Cadence"><Select value={String(cadenceDays)} onChange={(e) => setCadenceDays(Number(e.target.value))}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>every {n}d</option>)}</Select></Field>
            <Field label="Depth"><Select value={String(depth)} onChange={(e) => setDepth(Number(e.target.value))}><option value="0">0 · generic</option><option value="1">1 · profile</option><option value="2">2 · chat</option></Select></Field>
            <div className="flex items-end"><Button onClick={generate} disabled={loading || !twinId}>{loading ? "Generating…" : "Generate"}</Button></div>
          </CardBody>
        </Card>

        {result && (
          <>
            <Card className="border-indigo-200">
              <CardHeader>
                <CardTitle className="text-neutral-900">📱 {result.notification.title}</CardTitle>
                <div className="text-xs text-neutral-500">sends at {result.notification.sendHourLocal}:00 local · {result.mode} mode</div>
              </CardHeader>
              <CardBody className="space-y-2">
                <p className="text-base text-neutral-800">{result.notification.body}</p>
                <p className="text-xs text-neutral-500">Why: {result.notification.rationale}</p>
              </CardBody>
            </Card>

            <Card>
              <CardHeader><CardTitle>Agent reaction (in character)</CardTitle></CardHeader>
              <CardBody className="space-y-1 text-sm">
                <div className="flex items-center gap-2">
                  <Badge className={result.reaction.opened ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}>
                    {result.reaction.opened ? "opened" : "ignored"}
                  </Badge>
                  <span className="text-neutral-500">sentiment {result.reaction.sentiment.toFixed(2)}</span>
                </div>
                <p className="text-neutral-700">“{result.reaction.reasoning}”</p>
              </CardBody>
            </Card>
          </>
        )}
      </div>
    </main>
  );
}
