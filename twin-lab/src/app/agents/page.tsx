"use client";
import { useEffect, useState } from "react";
import type { Agent, AgentViz } from "@/lib/types";
import { Card, CardBody, Badge } from "@/components/ui";

interface RunSnapshot {
  agents: Agent[];
  viz: { variant: AgentViz[] };
}

export default function AgentsPage() {
  const [data, setData] = useState<RunSnapshot | null>(null);
  useEffect(() => {
    fetch("/api/run").then((r) => r.json()).then((j) => setData(j?.agents ? j : null));
  }, []);

  if (!data) {
    return <main className="p-6 text-sm text-neutral-500">No run yet — head to the Simulator and spawn some agents.</main>;
  }

  const rows = data.agents.map((a, i) => ({ a, v: data.viz.variant[i] }));
  const reEngaged = rows.filter((r) => r.v.reEngaged).length;

  return (
    <main className="mx-auto max-w-6xl space-y-3 p-6">
      <div className="flex items-baseline gap-3">
        <h1 className="text-lg font-semibold">{data.agents.length} simulated agents</h1>
        <span className="text-sm text-neutral-500">{reEngaged} re-engaged under contextual, well-timed notifications</span>
      </div>
      <div className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
        {rows.map(({ a, v }) => {
          const replied = v.frames.some((f) => f.chatting);
          return (
            <Card key={a.id}>
              <CardBody className="space-y-1 pt-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold text-neutral-800">{a.name}</span>
                  <span className="text-xs text-neutral-400">{a.age} · uses {a.usagePattern.replace("_", " ")}</span>
                  <span className="ml-auto text-base" title={v.reEngaged ? (replied ? "re-engaged, had conversations" : "re-engaged") : "not reached"}>
                    {v.reEngaged ? (replied ? "💬" : "🙂") : "😴"}
                  </span>
                </div>
                <div className="flex flex-wrap gap-1">
                  <Badge className="bg-indigo-50 text-indigo-700">{a.topic.replace("_", " ")}</Badge>
                  <Badge>{a.label}</Badge>
                </div>
                <div className="text-xs italic text-neutral-500">“{a.chatLine}”</div>
              </CardBody>
            </Card>
          );
        })}
      </div>
    </main>
  );
}
