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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="max-h-[88vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/10 bg-[#15110b] shadow-[0_20px_60px_rgba(0,0,0,0.6)]" onClick={(e) => e.stopPropagation()}>
        <div className="sticky top-0 flex items-start justify-between border-b border-white/10 bg-[#15110b] px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-semibold text-stone-50">{agent.name}</span>
              <span className="text-sm text-stone-500">{agent.age} · {p.sign} · uses {agent.usagePattern.replace("_", " ")}</span>
            </div>
            <div className="mt-1 flex flex-wrap gap-1">
              <Badge className="border-amber-400/20 bg-amber-500/10 text-amber-300">{agent.topic.replace("_", " ")}</Badge>
              <Badge>{agent.label}</Badge>
              <Badge className={replied ? "border-amber-400/40 bg-amber-500/15 text-amber-100" : viz.reEngaged ? "border-amber-400/20 bg-amber-500/10 text-amber-300" : ""}>
                {replied ? "💬 re-engaged & talked" : viz.reEngaged ? "re-engaged" : "not reached"}
              </Badge>
            </div>
          </div>
          <button onClick={onClose} className="rounded-lg px-2 py-1 text-stone-500 hover:bg-white/5 hover:text-stone-300">✕</button>
        </div>

        <div className="space-y-4 px-5 py-4 text-sm">
          <div className="rounded-xl border border-amber-700/25 bg-gradient-to-r from-amber-500/15 to-amber-800/15 p-3">
            <div className="text-xs font-semibold uppercase tracking-wide text-amber-300">The data fed into this agent</div>
            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-stone-300">
              <span><b className="tnum text-stone-100">{p.messagesSaved.toLocaleString()}</b> messages</span>
              <span><b className="tnum text-stone-100">{p.savedFacts.length}</b> saved facts</span>
              <span><b className="tnum text-stone-100">{p.monthsOnApp}</b> months on the app</span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-stone-500">Identity</div>
              <div className="mt-1 text-stone-300">{p.occupation}</div>
              <div className="text-stone-500">from {p.hometown} · lives in {p.livesIn}</div>
            </div>
            <div>
              <div className="text-xs font-semibold uppercase tracking-wide text-stone-500">Relationships</div>
              <div className="mt-1 text-stone-300">{p.relationship.status}{p.relationship.partner ? ` · ${p.relationship.partner}` : ""}</div>
              <div className="text-stone-500">best friend: {p.bestFriend}</div>
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-stone-500">Family</div>
            <div className="mt-1 text-stone-300">{p.family}</div>
          </div>

          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-stone-500">Saved about them</div>
            <div className="mt-1 flex flex-wrap gap-1">
              {p.savedFacts.map((fct, i) => <Badge key={i} className="font-normal">{fct}</Badge>)}
            </div>
          </div>

          <div>
            <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-stone-500">Their chat history</div>
            <div className="space-y-1.5">
              {agent.conversation.map((t, i) => (
                <div key={i} className={cn("max-w-[85%] rounded-lg px-2.5 py-1.5 text-xs", t.who === "bot" ? "bg-amber-500/15 text-amber-100" : "ml-auto bg-white/5 text-stone-200")}>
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
    return <main className="p-6 text-sm text-stone-500">No run yet — head to the Simulator and spawn some agents.</main>;
  }

  const rows = data.agents.map((a, i) => ({ a, v: data.viz.variant[i], i }));
  const reEngaged = rows.filter((r) => r.v.reEngaged).length;

  return (
    <main className="mx-auto max-w-[1900px] space-y-4 px-5 py-8 md:px-8 lg:px-14 xl:px-20">
      <div className="flex items-baseline gap-3">
        <h1 className="text-lg font-semibold text-stone-100">{data.agents.length} simulated users</h1>
        <span className="text-sm text-stone-500">each a full identity · {reEngaged} re-engaged · click any to see their data</span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {rows.map(({ a, v, i }) => {
          const replied = v.frames.some((f) => f.chatting);
          return (
            <button key={a.id} onClick={() => setSelected(i)} className="text-left">
              <Card className="transition-colors hover:border-amber-400/40">
                <CardBody className="space-y-1 pt-3">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-stone-100">{a.name}</span>
                    <span className="text-xs text-stone-500">{a.age} · {a.profile.sign} · {a.profile.livesIn}</span>
                    <span className="ml-auto text-base">{v.reEngaged ? (replied ? "💬" : "🙂") : "😴"}</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <Badge className="border-amber-400/20 bg-amber-500/10 text-amber-300">{a.topic.replace("_", " ")}</Badge>
                    <Badge>{a.label}</Badge>
                  </div>
                  <div className="text-xs italic text-stone-500">“{a.chatLine}”</div>
                  <div className="text-[11px] text-stone-600">{a.profile.messagesSaved.toLocaleString()} messages · {a.profile.savedFacts.length} facts saved</div>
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
