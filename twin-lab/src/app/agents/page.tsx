"use client";
import { useEffect, useState } from "react";
import type { Agent, AgentViz } from "@/lib/types";
import { Card, CardBody, Badge } from "@/components/ui";
import { cn } from "@/lib/ui";

interface RunSnapshot {
  agents: Agent[];
  viz: { variant: AgentViz[] };
}

function DetailModal({ agent, viz, onClose }: { agent: Agent; viz: AgentViz; onClose: () => void }) {
  const p = agent.profile;
  const replied = viz.frames.some((f) => f.chatting);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" onClick={onClose}>
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 flex items-start justify-between border-b border-neutral-100 bg-white px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-semibold text-neutral-900">{agent.name}</span>
              <span className="text-sm text-neutral-400">{agent.age} · {p.sign} · uses {agent.usagePattern.replace("_", " ")}</span>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              <Badge className="bg-indigo-50 text-indigo-700">{agent.topic.replace("_", " ")}</Badge>
              <Badge>{agent.label}</Badge>
              <Badge className={replied ? "bg-emerald-50 text-emerald-700" : viz.reEngaged ? "bg-amber-50 text-amber-700" : "bg-neutral-100"}>
                {replied ? "💬 re-engaged & talked" : viz.reEngaged ? "re-engaged" : "not reached"}
              </Badge>
            </div>
          </div>
          <button onClick={onClose} className="rounded-md px-2 py-1 text-neutral-400 hover:bg-neutral-100">✕</button>
        </div>

        <div className="space-y-4 px-5 py-4 text-sm">
          <div className="rounded-lg bg-gradient-to-r from-indigo-50 to-violet-50 p-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-indigo-600">The data fed into this agent</div>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-neutral-700">
              <span><b className="tnum">{p.messagesSaved.toLocaleString()}</b> messages</span>
              <span><b className="tnum">{p.savedFacts.length}</b> saved facts</span>
              <span><b className="tnum">{p.monthsOnApp}</b> months on the app</span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-neutral-400">Identity</div>
              <div className="mt-1 text-neutral-700">{p.occupation}</div>
              <div className="text-neutral-500">from {p.hometown} · lives in {p.livesIn}</div>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-neutral-400">Relationships</div>
              <div className="mt-1 text-neutral-700">{p.relationship.status}{p.relationship.partner ? ` · ${p.relationship.partner}` : ""}</div>
              <div className="text-neutral-500">best friend: {p.bestFriend}</div>
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-neutral-400">Family</div>
            <div className="mt-1 text-neutral-700">{p.family}</div>
          </div>

          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-neutral-400">Saved about them</div>
            <div className="mt-1 flex flex-wrap gap-1">
              {p.savedFacts.map((fct, i) => <Badge key={i} className="bg-neutral-100 font-normal">{fct}</Badge>)}
            </div>
          </div>

          <div>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-neutral-400">Their chat history</div>
            <div className="space-y-1.5">
              {agent.conversation.map((t, i) => (
                <div key={i} className={cn("max-w-[85%] rounded-lg px-2.5 py-1.5 text-xs", t.who === "bot" ? "bg-indigo-50 text-indigo-900" : "ml-auto bg-neutral-100 text-neutral-800")}>
                  {t.text}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function AgentsPage() {
  const [data, setData] = useState<RunSnapshot | null>(null);
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    fetch("/api/run").then((r) => r.json()).then((j) => setData(j?.agents ? j : null));
  }, []);

  if (!data) {
    return <main className="p-6 text-sm text-neutral-500">No run yet — head to the Simulator and spawn some agents.</main>;
  }

  const rows = data.agents.map((a, i) => ({ a, v: data.viz.variant[i], i }));
  const reEngaged = rows.filter((r) => r.v.reEngaged).length;

  return (
    <main className="mx-auto max-w-6xl space-y-3 p-6">
      <div className="flex items-baseline gap-3">
        <h1 className="text-lg font-semibold">{data.agents.length} simulated users</h1>
        <span className="text-sm text-neutral-500">each a full identity · {reEngaged} re-engaged · click any to see their data</span>
      </div>
      <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
        {rows.map(({ a, v, i }) => {
          const replied = v.frames.some((f) => f.chatting);
          return (
            <button key={a.id} onClick={() => setSelected(i)} className="text-left">
              <Card className="transition-colors hover:border-indigo-300">
                <CardBody className="space-y-1 pt-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-neutral-800">{a.name}</span>
                    <span className="text-xs text-neutral-400">{a.age} · {a.profile.sign} · {a.profile.livesIn}</span>
                    <span className="ml-auto text-base">{v.reEngaged ? (replied ? "💬" : "🙂") : "😴"}</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <Badge className="bg-indigo-50 text-indigo-700">{a.topic.replace("_", " ")}</Badge>
                    <Badge>{a.label}</Badge>
                  </div>
                  <div className="text-xs italic text-neutral-500">“{a.chatLine}”</div>
                  <div className="text-[11px] text-neutral-400">{a.profile.messagesSaved.toLocaleString()} messages · {a.profile.savedFacts.length} facts saved</div>
                </CardBody>
              </Card>
            </button>
          );
        })}
      </div>
      {selected !== null && <DetailModal agent={data.agents[selected]} viz={data.viz.variant[selected]} onClose={() => setSelected(null)} />}
    </main>
  );
}
