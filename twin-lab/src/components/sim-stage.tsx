"use client";
import { useEffect, useState } from "react";
import type { AgentViz, TestResult } from "@/lib/types";
import { AgentGrid } from "./agent-grid";
import { Button } from "./ui";
import { cn } from "@/lib/ui";

export interface RunData {
  result: TestResult;
  viz: { control: AgentViz[]; variant: AgentViz[] };
}

const activeAt = (agents: AgentViz[], day: number) =>
  agents.filter((a) => a.frames[Math.min(day, a.frames.length - 1)].active).length;
const conversationsUpTo = (agents: AgentViz[], day: number) =>
  agents.reduce((s, a) => s + a.frames.slice(0, day + 1).filter((f) => f.replied).length, 0);

export function SimStage({ run }: { run: RunData }) {
  const days = run.result.days;
  const [day, setDay] = useState(0);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    setDay(0);
    setPlaying(true);
  }, [run]);

  useEffect(() => {
    if (!playing) return;
    if (day >= days - 1) {
      setPlaying(false);
      return;
    }
    const t = setTimeout(() => setDay((d) => d + 1), 560);
    return () => clearTimeout(t);
  }, [playing, day, days]);

  const n = run.result.agentCount;
  const vActive = activeAt(run.viz.variant, day);
  const cActive = activeAt(run.viz.control, day);
  const vConv = conversationsUpTo(run.viz.variant, day);
  const cConv = conversationsUpTo(run.viz.control, day);

  return (
    <div className="space-y-3">
      {/* controls */}
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={() => (day >= days - 1 ? (setDay(0), setPlaying(true)) : setPlaying((p) => !p))}>
          {day >= days - 1 ? "↻ Replay" : playing ? "⏸ Pause" : "▶ Play"}
        </Button>
        <div className="text-sm font-medium tnum text-neutral-700">Day {day + 1} / {days}</div>
        <input
          type="range" min={0} max={days - 1} value={day}
          onChange={(e) => { setPlaying(false); setDay(Number(e.target.value)); }}
          className="h-1.5 flex-1 min-w-[160px] cursor-pointer accent-indigo-600"
        />
        <div className="flex gap-4 text-xs tnum">
          <span className="text-indigo-700">Variant {Math.round((vActive / n) * 100)}% active · {vConv} chats</span>
          <span className="text-orange-700">Control {Math.round((cActive / n) * 100)}% active · {cConv} chats</span>
        </div>
      </div>

      {/* two stages */}
      <div className="grid gap-3 lg:grid-cols-2">
        <AgentGrid
          agents={run.viz.variant} day={day} accent="indigo"
          title="Variant — contextual & well-timed"
          subtitle="references what they shared, sent when they're reachable"
        />
        <AgentGrid
          agents={run.viz.control} day={day} accent="orange"
          title="Control — generic & scheduled"
          subtitle={'"Don\'t break your streak!" at 9am for everyone'}
        />
      </div>

      <div className="flex flex-wrap gap-3 text-[11px] text-neutral-500">
        <span>🙂 idle</span><span>👀 reading</span><span>😊 chatting</span><span>🔔 notified</span><span>😴 churned</span>
        <span className="ml-auto">Each agent is a synthetic chatbot user with a real situation. Watch contextual nudges pull them back into conversation.</span>
      </div>
    </div>
  );
}
