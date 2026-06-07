"use client";
import { useEffect, useRef, useState } from "react";
import type { TestResult, Example } from "@/lib/types";
import { AgentCells, type RunData } from "@/components/cells";
import { EngagementCurve } from "@/components/charts";
import { Card, CardBody, CardHeader, CardTitle, Button, Field, Select, Badge } from "@/components/ui";
import { pct } from "@/lib/ui";

const DEFAULT_SCENARIO =
  "Our users chat with a wellness, mental-health & astrology companion. We believe notifications that reference what each person actually shared — a breakup, a rough week, a big decision — and that arrive when they're actually free (not mid-commute) will pull them back into conversation, versus generic 9am reminders.";

// believable "the simulation is actually running" stages, so a 48-hour run never feels instant
const SIM_PHASES = [
  "Spawning {n} agents with full identities & chat histories…",
  "Simulating 48 hours of each person's real daily routine…",
  "Delivering notifications & watching who actually comes back…",
  "Measuring retention lift, conversations & significance…",
];

interface PreviewData {
  llm: boolean;
  model: string;
  agent: {
    name: string; age: number; topic: string; label: string; chatLine: string;
    livesIn: string; occupation: string; sign: string;
    relationship: { status: string; partner?: string };
    bestFriend: string; family: string; savedFacts: string[];
    usagePattern: string; monthsOnApp: number; messagesSaved: number;
  };
  control: { body: string; hourLabel: string };
  variant: { body: string; hourLabel: string; aiWritten: boolean };
  followup: { body: string; hourLabel: string; aiWritten: boolean };
  memory?: { available: boolean; recalled: number };
}

/* ----- layout primitives (local — this page is the only consumer) ----- */

function Step({ n, title, desc, last, children }: { n: number; title: string; desc?: string; last?: boolean; children: React.ReactNode }) {
  return (
    <section className="relative pl-11 sm:pl-14">
      <div className="absolute left-0 top-0 flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-amber-300 to-amber-600 text-sm font-semibold text-stone-900 shadow-[0_0_22px_-4px_rgba(217,164,65,0.85)] sm:h-9 sm:w-9">{n}</div>
      {!last && <div className="absolute left-4 top-10 -bottom-6 w-px bg-gradient-to-b from-amber-200/20 to-transparent sm:left-[18px]" />}
      <div className="mb-3">
        <h2 className="text-lg font-semibold tracking-tight text-stone-100">{title}</h2>
        {desc && <p className="mt-0.5 text-sm text-stone-500">{desc}</p>}
      </div>
      {children}
    </section>
  );
}

// claude-haiku-4-5 → "Claude Haiku 4.5"
function fmtModel(m: string) {
  const parts = m.replace(/^claude-/, "").split("-");
  const tier = parts.shift() ?? "";
  const ver = parts.join(".");
  return `Claude ${tier.charAt(0).toUpperCase()}${tier.slice(1)}${ver ? ` ${ver}` : ""}`;
}

function StatusPill({ status }: { status: { llm: boolean; model: string } | null }) {
  if (!status) return <span className="h-7 w-36 animate-pulse rounded-full bg-white/5" />;
  const live = status.llm;
  return (
    <span className={`inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-3 py-1 text-xs font-medium ${live ? "border-amber-400/30 bg-amber-500/10 text-amber-200" : "border-stone-500/30 bg-stone-500/10 text-stone-400"}`}>
      <span className={`dot-live inline-block h-1.5 w-1.5 rounded-full ${live ? "text-amber-400 bg-amber-400" : "bg-stone-400"}`} />
      {live ? <>Live · {fmtModel(status.model)}</> : "Template mode · no API key"}
    </span>
  );
}

/* ----- step 2: the design / preview card ----- */

function NotifColumn({ tone, kicker, time, body, outcome, loading, badge }: { tone: "control" | "variant"; kicker: string; time: string; body: string; outcome: React.ReactNode; loading?: boolean; badge?: React.ReactNode }) {
  const v = tone === "variant";
  return (
    <div className={`rounded-xl border p-3 ${v ? "border-amber-400/30 bg-amber-500/[0.08]" : "border-white/10 bg-white/[0.02]"}`}>
      <div className="flex items-center justify-between gap-2">
        <div className={`text-[10px] font-semibold uppercase tracking-wide ${v ? "text-amber-300" : "text-stone-500"}`}>{kicker}</div>
        {badge}
      </div>
      <div className={`mt-1 text-[11px] ${v ? "text-amber-300/80" : "text-stone-400/80"}`}>{time}</div>
      <div className={`mt-2 min-h-[3.5rem] rounded-lg p-2.5 text-sm ${v ? "bg-[#100d08] text-stone-100 shadow-[inset_0_0_0_1px_rgba(217,164,65,0.25)]" : "bg-black/20 text-stone-300"}`}>
        {loading ? <span className="inline-flex items-center gap-2 text-stone-500"><span className="h-3 w-3 animate-spin rounded-full border-2 border-amber-400/40 border-t-amber-300" /> Claude is writing…</span> : body}
      </div>
      <div className="mt-1.5 text-[11px] font-medium">{outcome}</div>
    </div>
  );
}

function DesignPreview({ data, loading, onAnother }: { data: PreviewData | null; loading: boolean; onAnother: () => void }) {
  const a = data?.agent;
  return (
    <Card className="glow overflow-hidden">
      <CardBody className="space-y-4 pt-4">
        {/* who we're reaching */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-semibold text-stone-100">{a ? `${a.name}, ${a.age}` : "…"}</span>
              {a && <Badge className="border-amber-400/20 bg-amber-500/10 text-amber-300">{a.label}</Badge>}
              {a && <span className="text-xs text-stone-500">· usually active {a.usagePattern.replace("_", " ")}</span>}
              {!!data?.memory?.recalled && <span className="rounded-full border border-amber-400/20 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-200" title="Recalled from past simulations via Mubit">🧠 {data.memory.recalled} past lesson{data.memory.recalled > 1 ? "s" : ""} applied</span>}
            </div>
            {a && (
              <div className="mt-1 text-xs text-stone-500">
                {a.livesIn} · {a.occupation} · {a.sign} · {a.relationship.status}{a.relationship.partner ? ` (${a.relationship.partner})` : ""} · {a.monthsOnApp}mo on app · {a.messagesSaved.toLocaleString()} msgs
              </div>
            )}
          </div>
          <Button variant="outline" onClick={onAnother} disabled={loading} className="h-8 shrink-0 px-3 text-xs">↻ Try another user</Button>
        </div>

        {a && (
          <div className="flex flex-wrap gap-1.5">
            {a.savedFacts.slice(0, 4).map((f) => (
              <span key={f} className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-[11px] text-stone-400">{f}</span>
            ))}
          </div>
        )}
        {a && <div className="rounded-md bg-white/5 p-2 text-xs italic text-stone-400">“{a.chatLine}”</div>}

        {/* the A/B on this one person */}
        <div className="grid gap-3 sm:grid-cols-2">
          <NotifColumn
            tone="control"
            kicker="Generic blast · what most apps send"
            time={`${data?.control.hourLabel ?? "9am"} · everyone, mid-commute`}
            body={data?.control.body ?? "Don't break your streak!"}
            outcome={<span className="text-stone-500">😴 glanced at lock screen → ignored</span>}
          />
          <NotifColumn
            tone="variant"
            kicker="Contextual + well-timed · Retention Lab"
            time={`${data?.variant.hourLabel ?? "8pm"} · when ${a?.name ? `${a.name}'s` : "they're"} actually free`}
            body={data?.variant.body ?? ""}
            loading={loading}
            badge={data?.variant.aiWritten ? <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">✨ written live by Claude</span> : undefined}
            outcome={<span className="text-amber-300">💬 opened & replied within minutes</span>}
          />
        </div>

        {/* the intelligent timed follow-up */}
        <div className="rounded-xl border border-amber-700/25 bg-amber-900/[0.12] p-3">
          <div className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-wide text-amber-400/90">
            <span>＋2h later · intelligent follow-up</span>
            {data?.followup.aiWritten && <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] text-amber-200">✨ Claude</span>}
          </div>
          <div className="mt-1.5 text-sm text-stone-200">{loading ? <span className="text-stone-500">…</span> : `💬 ${data?.followup.body ?? ""}`}</div>
          <div className="mt-1 text-[11px] text-stone-500">Only the smart app remembers to check back on what they were going through.</div>
        </div>
      </CardBody>
    </Card>
  );
}

/* ----- results ----- */

function KpiCompare({ label, variant, control, fmt }: { label: string; variant: number; control: number; fmt: (x: number) => string }) {
  const lift = control > 0 ? ((variant - control) / control) * 100 : 100;
  return (
    <Card className="glow">
      <CardBody className="pt-4">
        <div className="text-xs uppercase tracking-wide text-stone-500">{label}</div>
        <div className="mt-1 flex items-end gap-2">
          <span className="text-2xl font-semibold tnum text-amber-300">{fmt(variant)}</span>
          <span className="text-sm tnum text-stone-500">vs {fmt(control)}</span>
        </div>
        <div className="text-xs font-medium text-amber-400">▲ {lift.toFixed(0)}% lift</div>
      </CardBody>
    </Card>
  );
}

function ExampleCard({ ex }: { ex: Example }) {
  return (
    <Card className="glow">
      <CardBody className="space-y-2 pt-4">
        <div className="flex items-center gap-2">
          <Badge className="border-amber-400/20 bg-amber-500/10 text-amber-300">{ex.topic.replace("_", " ")}</Badge>
          <span className="text-sm font-semibold text-stone-100">{ex.name}</span>
          <span className="text-xs text-stone-500">· {ex.label}</span>
        </div>
        <div className="rounded-md bg-white/5 p-2 text-xs italic text-stone-400">“{ex.chatLine}”</div>
        <div className="grid gap-2 sm:grid-cols-2">
          <div className="rounded-md border border-white/10 bg-white/[0.02] p-2">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-stone-500">Control · 9am</div>
            <div className="mt-0.5 text-xs text-stone-400">{ex.control.body}</div>
            <div className="mt-1 text-[11px] text-stone-500">{ex.controlReengaged ? "opened it" : "😴 ignored → drifted off"}</div>
          </div>
          <div className="rounded-md border border-amber-400/25 bg-amber-500/[0.08] p-2">
            <div className="text-[10px] font-semibold uppercase tracking-wide text-amber-300">Variant · {ex.variant.hourLocal}:00{ex.aiWritten ? " · ✨ AI" : ""}</div>
            <div className="mt-0.5 text-xs text-stone-200">{ex.variant.body}</div>
            <div className="mt-1 text-[11px] font-medium text-amber-300">{ex.variantReplied ? "💬 picked up & replied" : ex.variantReengaged ? "re-engaged" : "delivered"}</div>
          </div>
        </div>
      </CardBody>
    </Card>
  );
}

/* ----- page ----- */

export default function SimulatorPage() {
  const [scenario, setScenario] = useState(DEFAULT_SCENARIO);
  const [agentCount, setAgentCount] = useState(50);
  const [status, setStatus] = useState<{ llm: boolean; model: string; memory?: boolean } | null>(null);
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [seed, setSeed] = useState(0);
  const [run, setRun] = useState<RunData | null>(null);
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState(0);
  const [runError, setRunError] = useState<string | null>(null);
  const [runMemory, setRunMemory] = useState<{ available: boolean; remembered: number } | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  async function loadPreview(nextSeed: number) {
    setPreviewLoading(true);
    setSeed(nextSeed);
    try {
      const r = await fetch("/api/preview", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ scenario, seed: nextSeed }),
      });
      setPreview(await r.json());
    } catch {
      /* the live preview is non-critical — keep whatever's there if the fetch fails */
    } finally {
      setPreviewLoading(false);
    }
  }

  // on mount: read live-AI status + load one live preview so step 2 is never empty
  useEffect(() => {
    fetch("/api/status").then((r) => r.json()).then(setStatus).catch(() => {});
    loadPreview(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function fire() {
    setRun(null);
    setRunError(null);
    setRunMemory(null);
    setLoading(true);
    setPhase(0);
    // step through believable simulation phases so a 50–150-agent / 48-hour run doesn't feel instant
    const stepMs = 720;
    const timer = setInterval(() => setPhase((p) => Math.min(p + 1, SIM_PHASES.length - 1)), stepMs);
    const minBeat = new Promise<void>((res) => setTimeout(res, stepMs * SIM_PHASES.length));
    try {
      const r = await fetch("/api/run", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ scenario, agentCount }),
      });
      if (!r.ok) throw new Error(`server responded ${r.status}`);
      const data = await r.json();
      await minBeat; // let it play out for a beat even when the compute returns instantly
      setRun(data);
      setRunMemory((data as { memory?: { available: boolean; remembered: number } }).memory ?? null);
      setTimeout(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 80);
    } catch {
      // graceful failure (e.g. dev server restarting) instead of an unhandled error overlay
      setRunError("Couldn't reach the simulator — the dev server may be restarting. Give it a moment and try again.");
    } finally {
      clearInterval(timer);
      setLoading(false);
    }
  }

  const result: TestResult | undefined = run?.result;

  return (
    <main className="mx-auto max-w-[1900px] space-y-12 px-5 py-8 md:px-8 lg:px-14 xl:px-20">
      {/* hero */}
      <header className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-stone-50 sm:text-4xl">Test <span className="text-gradient">retention</span> before you ship</h1>
          <div className="flex flex-wrap items-center gap-2">
            <StatusPill status={status} />
            {status?.memory && (
              <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border border-amber-400/25 bg-amber-500/10 px-3 py-1 text-xs font-medium text-amber-200">🧠 Mubit memory</span>
            )}
          </div>
        </div>
        <p className="max-w-3xl text-sm text-stone-400">
          Spawn your user base as agents with real identities and daily routines, design a smarter notification,
          and A/B it for retention in seconds. Notifications are just one lever — <span className="text-stone-200">retention is the game.</span>
        </p>
      </header>

      <div className="space-y-10">
        {/* 1 — build the users */}
        <Step n={1} title="Build your user base" desc="Describe who uses your app. Each becomes an agent with a full identity, chat history, and a 48-hour daily routine.">
          <Card>
            <CardBody className="pt-4">
              <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_300px]">
                <Field label="Scenario">
                  <textarea value={scenario} onChange={(e) => setScenario(e.target.value)}
                    className="h-full min-h-[150px] w-full resize-none rounded-xl border border-white/10 bg-black/20 p-3 text-sm leading-relaxed text-stone-200 transition-colors focus:border-amber-400/40 focus:outline-none focus:ring-2 focus:ring-[#d9a441]/40" />
                </Field>
                <div className="flex flex-col gap-4">
                  <Field label="How many users">
                    <Select value={String(agentCount)} onChange={(e) => setAgentCount(Number(e.target.value))} className="w-full">
                      {[25, 50, 100, 150].map((n) => <option key={n} value={n}>{n} agents</option>)}
                    </Select>
                  </Field>
                  <p className="text-xs leading-relaxed text-stone-500">Tweak the scenario, then preview the notification it produces on a real person — before committing to the full {agentCount}-agent run.</p>
                </div>
              </div>
            </CardBody>
          </Card>
        </Step>

        {/* 2 — design the notification (live) */}
        <Step n={2} title="Design the notification" desc="Generic blast vs. a contextual, well-timed message — written live from this person's identity, plus an intelligent follow-up.">
          <DesignPreview data={preview} loading={previewLoading} onAnother={() => loadPreview(seed + 1)} />
        </Step>

        {/* 3 — run the A/B */}
        <Step n={3} title="Run the A/B test for retention" last desc="Fire every agent through 48 hours and measure what actually moves retention.">
          <Card className="grad-border">
            <CardBody className="flex flex-wrap items-center justify-between gap-4 pt-4">
              <div>
                <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-stone-500">KPIs tracked</div>
                <div className="flex flex-wrap gap-1.5">
                  {["Re-engagement", "Right-time delivery", "Conversations / user", "Sessions / user"].map((k) => <Badge key={k}>{k}</Badge>)}
                </div>
              </div>
              <Button onClick={fire} disabled={loading} className="h-11 px-6 text-sm">
                {loading ? "Spawning & simulating…" : `▶ Spawn ${agentCount} agents & run A/B`}
              </Button>
            </CardBody>
          </Card>
        </Step>
      </div>

      {/* running the simulation — staged so it reads as real compute, not an instant fake */}
      {loading && (
        <div className="fade-up rounded-2xl border border-amber-400/20 bg-[#15110b] p-5 shadow-[0_18px_40px_-24px_rgba(0,0,0,0.85)]">
          <div className="flex items-center gap-3">
            <span className="h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-amber-400/25 border-t-amber-400" />
            <span className="text-sm font-medium text-stone-200">{SIM_PHASES[phase].replace("{n}", String(agentCount))}</span>
            <span className="ml-auto text-xs tnum text-stone-500">{phase + 1}/{SIM_PHASES.length}</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
            <div className="h-full rounded-full bg-gradient-to-r from-amber-600 to-amber-300 transition-[width] duration-700 ease-out" style={{ width: `${((phase + 1) / SIM_PHASES.length) * 100}%` }} />
          </div>
        </div>
      )}

      {!loading && runError && (
        <div className="rounded-2xl border border-rose-400/30 bg-rose-500/[0.08] p-4 text-sm text-rose-200">⚠ {runError}</div>
      )}

      {/* results */}
      {run && (
        <div ref={resultsRef} className="fade-up space-y-5 border-t border-white/10 pt-8">
          <Card className="overflow-hidden">
            <CardHeader><CardTitle>A day in the life · {run.result.hours} hours compressed</CardTitle></CardHeader>
            <CardBody><AgentCells run={run} /></CardBody>
          </Card>

          {result && (
            <>
              <Card className={result.winner === "variant" ? "grad-border" : ""}>
                <CardBody className="pt-4">
                  <div className="text-lg font-semibold text-stone-50">
                    {result.winner === "variant" ? "Right time + right message won 🎉" : "No clear winner"}
                  </div>
                  <div className="text-sm text-stone-400">
                    +{result.reEngageLiftPct.toFixed(0)}% re-engagement and +{result.conversationLiftPct.toFixed(0)}% more conversations vs generic 9am pings
                    {" · "}p={result.pValueReengage < 0.0001 ? "<0.0001" : result.pValueReengage.toFixed(4)} {result.significant ? "(significant)" : "(not significant — try more agents)"} across {result.agentCount} agents over {result.hours}h.
                  </div>
                  {!!runMemory?.remembered && (
                    <div className="mt-2 inline-flex items-center gap-1.5 rounded-full border border-amber-400/20 bg-amber-500/10 px-2.5 py-1 text-xs font-medium text-amber-200" title="Saved to Mubit operational memory">🧠 Stored {runMemory.remembered} new lesson{runMemory.remembered > 1 ? "s" : ""} to Mubit — future runs will recall them</div>
                  )}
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
                <h2 className="mb-2 text-sm font-semibold text-stone-300">Why it worked — real agents, real moments</h2>
                <div className="grid gap-3 md:grid-cols-2">
                  {result.examples.map((ex, i) => <ExampleCard key={i} ex={ex} />)}
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </main>
  );
}
