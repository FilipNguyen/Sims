"use client";
import { useState } from "react";
import Link from "next/link";
import { LoopDiagram } from "@/components/loop-diagram";
import { Card, CardBody, CardHeader, CardTitle, Button } from "@/components/ui";

const BEATS = [
  { href: "/cohort", title: "1 · Cohort", body: "1,000 synthetic users with granular OCEAN personalities + behavior." },
  { href: "/notifications", title: "2 · Notifications", body: "Personalized copy + send-time, written per user — and the agent reacts." },
  { href: "/experiments", title: "3 · A/B in seconds", body: "Retention curves, D1/D7/D30, churn, significance — over a simulated month." },
  { href: "/campaign", title: "4 · Self-improving", body: "The optimizer evolves the winner across generations, overnight." },
  { href: "/calibration", title: "5 · Trustworthy", body: "Calibrate against 'real' tests; the prediction gap shrinks." },
];

export default function Home() {
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  async function generate() {
    setBusy(true);
    await fetch("/api/cohort", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ size: 1000, seed: "demo" }) });
    setBusy(false);
    setDone(true);
  }

  return (
    <main className="mx-auto max-w-5xl space-y-8 p-8">
      <header className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight text-neutral-900">Digital Twin Notification Lab</h1>
        <p className="max-w-2xl text-neutral-600">
          Turn granular user data into thousands of LLM-infused digital twins, generate personalized wellness
          notifications, and A/B-test strategies against the twins over a simulated month — outputting real
          retention and behavior. A self-improving loop and sim-vs-real calibration make it compound. Decisions
          that take days of live testing resolve in seconds.
        </p>
        <LoopDiagram />
        <div className="flex items-center gap-3 pt-1">
          <Button onClick={generate} disabled={busy}>{busy ? "Generating…" : "Generate 1,000 twins"}</Button>
          {done && <Link className="text-sm font-medium text-indigo-600 hover:underline" href="/cohort">View the cohort →</Link>}
        </div>
      </header>

      <section className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {BEATS.map((b) => (
          <Link key={b.href} href={b.href}>
            <Card className="h-full transition-colors hover:border-indigo-300">
              <CardHeader><CardTitle className="text-base text-neutral-900">{b.title}</CardTitle></CardHeader>
              <CardBody className="text-sm text-neutral-600">{b.body}</CardBody>
            </Card>
          </Link>
        ))}
      </section>

      <p className="text-xs text-neutral-500">
        Runs fully offline (deterministic) with no API key. Set <code className="rounded bg-neutral-100 px-1">LLM_API_KEY</code> for live, cloud-written copy and in-character agent reactions on the Notifications page.
      </p>
    </main>
  );
}
