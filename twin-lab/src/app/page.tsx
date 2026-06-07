"use client";
import { useState } from "react";
import type { TestResult, AgentViz, Example } from "@/lib/types";
import { SimStage, type RunData } from "@/components/sim-stage";
import { RetentionCurve } from "@/components/charts";
import { Card, CardBody, CardHeader, CardTitle, Button, Field, Select, Badge } from "@/components/ui";
import { pct } from "@/lib/ui";

const DEFAULT_SCENARIO =
  "Our users chat with a wellness, mental-health & astrology companion. We believe notifications that reference what each person actually shared — a breakup, a rough week at work, a big decision — and that arrive when they're reachable will pull them back into conversation and improve retention, versus generic scheduled reminders.";

function KpiCompare({ label, variant, control, fmt }: { label: string; variant: number; control: number; fmt: (x: number) => string }) {
  const lift = control > 0 ? ((variant - control) / control) * 100 : 100;
  return (
    <Card>
      <CardBody className="pt-4">
        <div className="text-xs uppercase tracking-wide text-neutral-500">{label}</div>
        <div className="mt-1 flex items-end gap-2">
          <span className="text-2xl font-semibold tnum text-indigo-700">{fmt(variant)}</span>
          <span className="text-sm tnum text-orange-600">vs {fmt(control)}</span>
        </div>
        <div className="text-xs font-medium text-emerald-600">▲ {lift.toFixed(0)}% lift</div>
      </CardBody>
    </Card>
  );
}

function ExampleCard({ ex }: { ex: Example }) {
  return (
    <Card>
      <CardBody className="space-y-2 pt-4">
        <div className="flex items-center gap-2">
          <Badge className="bg-indigo-50 text-indigo-700">{ex.topic.replace("_", " ")}</Badge>
          <span className="text-sm font-semibold text-neutral-800">{ex.name}</span>
          <span className="text-xs text-neutral-400">· {ex.label} · uses app {ex.usagePattern.replace("_", " ")}</span>
        </div>
        <div className="rounded-md bg-neutral-50 p-2 text-xs italic text-neutral-600">“{ex.chatLine}”</div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-md border border-orange-200 bg-orange-50/40 p-2">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-orange-600">Control · 9:00</div>
            <div className="mt-0.5 text-xs text-neutral-700">{ex.control.body}</div>
            <div className="mt-1 text-[11px] text-neutral-500">{ex.controlRetained ? "stayed, barely engaged" : "😴 ignored → churned"}</div>
          </div>
          <div className="rounded-md border border-indigo-200 bg-indigo-50/40 p-2">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-indigo-600">Variant · {ex.variant.hourLocal}:00</div>
            <div className="mt-0.5 text-xs text-neutral-800">{ex.variant.body}</div>
            <div className="mt-1 text-[11px] font-medium text-emerald-600">{ex.variantReplied ? "💬 replied & retained" : ex.variantRetained ? "opened · retained" : "opened"}</div>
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
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Notification A/B, simulated in seconds</h1>
        <p className="text-sm text-neutral-600">Describe the scenario, spawn agents, and watch contextual notifications pull people back into conversation — before testing on a single real user.</p>
      </header>

      {/* setup */}
      <Card>
        <CardBody className="space-y-4 pt-4">
          <Field label="Scenario">
            <textarea
              value={scenario} onChange={(e) => setScenario(e.target.value)} rows={3}
              className="w-full rounded-md border border-neutral-300 p-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-md border border-orange-200 p-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-orange-600">Control — what most apps do</div>
              <div className="mt-1 text-sm text-neutral-700">Generic & scheduled. Everyone gets “Don’t break your streak!” at 9am.</div>
            </div>
            <div className="rounded-md border border-indigo-200 p-3">
              <div className="text-xs font-semibold uppercase tracking-wide text-indigo-600">Variant — what we’re testing</div>
              <div className="mt-1 text-sm text-neutral-800">Contextual & well-timed. References their situation, sent when they’re reachable.</div>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-4">
            <div className="text-xs text-neutral-500">
              <div className="mb-1 font-semibold uppercase tracking-wide">KPIs tracked</div>
              <div className="flex flex-wrap gap-1">
                {["Retention", "Return rate", "Conversations started", "Open rate"].map((k) => (
                  <Badge key={k}>{k}</Badge>
                ))}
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

      {/* animated stage */}
      {run && (
        <Card>
          <CardHeader><CardTitle>Live simulation · {run.result.days} days compressed</CardTitle></CardHeader>
          <CardBody><SimStage run={run} /></CardBody>
        </Card>
      )}

      {/* results */}
      {result && (
        <div className="space-y-4">
          <Card className={result.winner === "variant" ? "border-emerald-300" : ""}>
            <CardBody className="pt-4">
              <div className="text-lg font-semibold text-neutral-900">
                {result.winner === "variant" ? "Contextual notifications won 🎉" : "No clear winner"}
              </div>
              <div className="text-sm text-neutral-600">
                +{result.retentionLiftPct.toFixed(0)}% retention and +{result.conversationLiftPct.toFixed(0)}% more conversations vs generic pings
                {" · "}p={result.pValueRetention.toFixed(4)} {result.significant ? "(significant)" : "(not significant)"} across {result.agentCount} agents.
              </div>
            </CardBody>
          </Card>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <KpiCompare label="Retention" variant={result.variant.retention} control={result.control.retention} fmt={pct} />
            <KpiCompare label="Return rate" variant={result.variant.returnRate} control={result.control.returnRate} fmt={pct} />
            <KpiCompare label="Conversations / user" variant={result.variant.conversationsPerUser} control={result.control.conversationsPerUser} fmt={(x) => x.toFixed(1)} />
            <KpiCompare label="Open rate" variant={result.variant.openRate} control={result.control.openRate} fmt={pct} />
          </div>

          <Card>
            <CardHeader><CardTitle>Retention over the {result.days}-day simulation</CardTitle></CardHeader>
            <CardBody><RetentionCurve data={result.retentionCurve} /></CardBody>
          </Card>

          <div>
            <h2 className="mb-2 text-sm font-semibold text-neutral-700">Why it worked — real agents, real moments</h2>
            <div className="grid gap-3 md:grid-cols-2">
              {result.examples.map((ex, i) => <ExampleCard key={i} ex={ex} />)}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
