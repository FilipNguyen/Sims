"use client";
import { useState } from "react";
import type { TestResult, Example } from "@/lib/types";
import { AgentCells, type RunData } from "@/components/cells";
import { EngagementCurve } from "@/components/charts";
import { Card, CardBody, CardHeader, CardTitle, Button, Field, Select, Badge } from "@/components/ui";
import { pct } from "@/lib/ui";

const DEFAULT_SCENARIO =
  "Our users chat with a wellness, mental-health & astrology companion. We believe notifications that reference what each person actually shared — a breakup, a rough week, a big decision — and that arrive when they're actually free (not mid-commute) will pull them back into conversation, versus generic 9am reminders.";

function KpiCompare({ label, variant, control, fmt }: { label: string; variant: number; control: number; fmt: (x: number) => string }) {
  const lift = control > 0 ? ((variant - control) / control) * 100 : 100;
  return (
    <Card>
      <CardBody className="pt-4">
        <div className="text-xs uppercase tracking-wide text-zinc-500">{label}</div>
        <div className="mt-1 flex items-end gap-2">
          <span className="text-2xl font-semibold tnum text-indigo-300">{fmt(variant)}</span>
          <span className="text-sm tnum text-orange-400">vs {fmt(control)}</span>
        </div>
        <div className="text-xs font-medium text-emerald-400">▲ {lift.toFixed(0)}% lift</div>
      </CardBody>
    </Card>
  );
}

function ExampleCard({ ex }: { ex: Example }) {
  return (
    <Card>
      <CardBody className="space-y-2 pt-4">
        <div className="flex items-center gap-2">
          <Badge className="border-indigo-400/20 bg-indigo-500/10 text-indigo-300">{ex.topic.replace("_", " ")}</Badge>
          <span className="text-sm font-semibold text-zinc-100">{ex.name}</span>
          <span className="text-xs text-zinc-500">· {ex.label} · active {ex.usagePattern.replace("_", " ")}</span>
        </div>
        <div className="rounded-md bg-white/5 p-2 text-xs italic text-zinc-400">“{ex.chatLine}”</div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-md border border-orange-400/25 bg-orange-500/5 p-2">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-orange-400">Control · 9:00 (mid-commute)</div>
            <div className="mt-0.5 text-xs text-zinc-300">{ex.control.body}</div>
            <div className="mt-1 text-[11px] text-zinc-500">{ex.controlReengaged ? "opened it" : "😴 ignored → drifted off"}</div>
          </div>
          <div className="rounded-md border border-indigo-400/25 bg-indigo-500/10 p-2">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-indigo-300">Variant · {ex.variant.hourLocal}:00 (free){ex.aiWritten ? " · ✨ AI-written" : ""}</div>
            <div className="mt-0.5 text-xs text-zinc-200">{ex.variant.body}</div>
            <div className="mt-1 text-[11px] font-medium text-emerald-400">{ex.variantReplied ? "💬 picked up & replied" : ex.variantReengaged ? "re-engaged" : "delivered"}</div>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}

export default function SimulatorPage() {
  const [scenario, setScenario] = useState(DEFAULT_SCENARIO);
  const [agentCount, setAgentCount] = useState(50);
  const [run, setRun] = useState<RunData | null>(null);
  const [loading, setLoading] = useState(false);

  async function fire() {
    setLoading(true);
    const r = await fetch("/api/run", {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ scenario, agentCount }),
    });
    setRun(await r.json());
    setLoading(false);
  }

  const result: TestResult | undefined = run?.result;

  return (
    <main className="mx-auto max-w-6xl space-y-6 p-6">
      <header className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-50">Test <span className="text-gradient">retention</span> before you ship</h1>
        <p className="max-w-3xl text-sm text-zinc-400">Spawn your user base as agents with real identities and daily routines, design a smarter notification, and A/B it for retention in seconds. Notifications are just one tool — retention is the game.</p>
        <div className="flex flex-wrap gap-2 text-xs">
          <span className="rounded-full border border-indigo-400/20 bg-indigo-500/10 px-2.5 py-1 font-medium text-indigo-300">1 · Build your users</span>
          <span className="rounded-full border border-violet-400/20 bg-violet-500/10 px-2.5 py-1 font-medium text-violet-300">2 · Design the notification</span>
          <span className="rounded-full border border-emerald-400/20 bg-emerald-500/10 px-2.5 py-1 font-medium text-emerald-300">3 · A/B for retention</span>
        </div>
      </header>

      <Card>
        <CardBody className="space-y-4 pt-4">
          <Field label="Scenario">
            <textarea value={scenario} onChange={(e) => setScenario(e.target.value)} rows={3}
              className="w-full rounded-lg border border-white/10 bg-white/5 p-2 text-sm text-zinc-200 focus:outline-none focus:ring-2 focus:ring-[#7c6df2]/60" />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-orange-400/25 bg-orange-500/5 p-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-orange-400">Control — what most apps do</div>
              <div className="mt-1 text-sm text-zinc-300">Generic & scheduled. Everyone gets “Don’t break your streak!” at 9am.</div>
            </div>
            <div className="rounded-lg border border-indigo-400/25 bg-indigo-500/10 p-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-indigo-300">Variant — what we’re testing</div>
              <div className="mt-1 text-sm text-zinc-200">Contextual & well-timed. References their situation, sent when they’re actually free.</div>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-4">
            <div className="text-xs text-zinc-500">
              <div className="mb-1 font-semibold uppercase tracking-wide">KPIs tracked</div>
              <div className="flex flex-wrap gap-1">
                {["Re-engagement", "Right-time delivery", "Conversations", "Sessions"].map((k) => <Badge key={k}>{k}</Badge>)}
              </div>
            </div>
            <Field label="Agents">
              <Select value={String(agentCount)} onChange={(e) => setAgentCount(Number(e.target.value))} className="w-28">
                {[25, 50, 100, 150].map((n) => <option key={n} value={n}>{n} agents</option>)}
              </Select>
            </Field>
            <Button onClick={fire} disabled={loading}>{loading ? "Spawning…" : `▶ Spawn ${agentCount} agents & run`}</Button>
          </div>
        </CardBody>
      </Card>

      {run && (
        <Card>
          <CardHeader><CardTitle>A day in the life · {run.result.hours} hours compressed</CardTitle></CardHeader>
          <CardBody><AgentCells run={run} /></CardBody>
        </Card>
      )}

      {result && (
        <div className="space-y-4">
          <Card className={result.winner === "variant" ? "border-emerald-400/30" : ""}>
            <CardBody className="pt-4">
              <div className="text-lg font-semibold text-zinc-50">
                {result.winner === "variant" ? "Right time + right message won 🎉" : "No clear winner"}
              </div>
              <div className="text-sm text-zinc-400">
                +{result.reEngageLiftPct.toFixed(0)}% re-engagement and +{result.conversationLiftPct.toFixed(0)}% more conversations vs generic 9am pings
                {" · "}p={result.pValueReengage.toFixed(4)} {result.significant ? "(significant)" : "(not significant)"} across {result.agentCount} agents over {result.hours}h.
              </div>
            </CardBody>
          </Card>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <KpiCompare label="Re-engagement" variant={result.variant.reEngageRate} control={result.control.reEngageRate} fmt={pct} />
            <KpiCompare label="Right-time delivery" variant={result.variant.rightTimeRate} control={result.control.rightTimeRate} fmt={pct} />
            <KpiCompare label="Conversations / user" variant={result.variant.conversationsPerUser} control={result.control.conversationsPerUser} fmt={(x) => x.toFixed(1)} />
            <KpiCompare label="Sessions / user" variant={result.variant.sessionsPerUser} control={result.control.sessionsPerUser} fmt={(x) => x.toFixed(1)} />
          </div>

          <Card>
            <CardHeader><CardTitle>App opens by hour — notifications spike engagement (or don’t)</CardTitle></CardHeader>
            <CardBody><EngagementCurve data={result.engagementByHour} /></CardBody>
          </Card>

          <div>
            <h2 className="mb-2 text-sm font-semibold text-zinc-300">Why it worked — real agents, real moments</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {result.examples.map((ex, i) => <ExampleCard key={i} ex={ex} />)}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
