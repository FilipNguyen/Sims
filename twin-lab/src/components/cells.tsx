"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Agent, AgentViz, TestResult } from "@/lib/types";
import { ACTIVITY_META, clockLabel } from "@/lib/activities";
import { chatFor } from "@/lib/chatlog";
import { PixelRoom } from "./pixel-room";
import { Button } from "./ui";
import { cn } from "@/lib/ui";

export interface RunData {
  result: TestResult;
  viz: { control: AgentViz[]; variant: AgentViz[] };
  agents: Agent[];
}

const N_FEATURED = 24;
const MS_PER_HOUR = 240;

export function AgentCells({ run }: { run: RunData }) {
  const { agents, viz } = run;
  const hours = run.result.hours;
  const [arm, setArm] = useState<"variant" | "control">("variant");
  const [hour, setHour] = useState(0);
  const [playing, setPlaying] = useState(true);
  const timeRef = useRef(0);

  const featured = useMemo(() => {
    const seen = new Set<string>();
    const order = agents.map((_, i) => i);
    const chosen: number[] = [];
    for (const i of order) { const k = agents[i].situationKey; if (seen.has(k)) continue; seen.add(k); chosen.push(i); if (chosen.length >= N_FEATURED) break; }
    for (const i of order) { if (chosen.length >= N_FEATURED) break; if (!chosen.includes(i)) chosen.push(i); }
    return chosen.slice(0, Math.min(N_FEATURED, agents.length));
  }, [agents]);

  const chats = useMemo(() => new Map(featured.map((i) => [i, chatFor(agents[i])] as const)), [featured, agents]);

  useEffect(() => { setHour(0); timeRef.current = 0; setPlaying(true); }, [run]);

  useEffect(() => {
    if (!playing) return;
    if (hour >= hours - 1) { setPlaying(false); return; }
    const t = setTimeout(() => { timeRef.current += 1; setHour((h) => h + 1); }, MS_PER_HOUR);
    return () => clearTimeout(t);
  }, [playing, hour, hours]);

  const reEngagedSoFar = featured.filter((i) => viz[arm][i].frames.slice(0, hour + 1).some((f) => f.notified && f.opened)).length;
  const chattingNow = featured.filter((i) => viz[arm][i].frames[hour].chatting).length;
  const ended = hour >= hours - 1;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex overflow-hidden rounded-md border border-white/10 text-sm">
          <button className={cn("px-3 py-1.5", arm === "variant" ? "bg-[#7c6df2] text-white" : "bg-white/5 text-zinc-400")} onClick={() => setArm("variant")}>Contextual & well-timed</button>
          <button className={cn("px-3 py-1.5", arm === "control" ? "bg-orange-500 text-white" : "bg-white/5 text-zinc-400")} onClick={() => setArm("control")}>Generic at 9am</button>
        </div>
        <Button onClick={() => (ended ? (timeRef.current = 0, setHour(0), setPlaying(true)) : setPlaying((p) => !p))}>
          {ended ? "↻ Replay" : playing ? "⏸ Pause" : "▶ Play"}
        </Button>
        <div className="w-32 text-sm font-medium tnum text-zinc-300">{clockLabel(hour)}</div>
        <input type="range" min={0} max={hours - 1} value={hour} onChange={(e) => { setPlaying(false); setHour(Number(e.target.value)); }} className="h-1.5 min-w-[140px] flex-1 cursor-pointer accent-[#7c6df2]" />
        <div className="text-xs tnum text-zinc-400"><b className="text-indigo-300">{reEngagedSoFar}</b>/{featured.length} re-engaged · <span className="text-emerald-400">{chattingNow} chatting</span></div>
      </div>

      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
        {featured.map((idx) => {
          const v = viz[arm][idx];
          const f = v.frames[hour];
          const meta = ACTIVITY_META[f.activity];
          const chat = chats.get(idx)!;
          const line = chat.reengage[Math.floor(timeRef.current / 1.5) % chat.reengage.length];
          const toast = f.followup ? `💬 ${chat.followup}` : `🔔 ${arm === "variant" ? chat.notif : "Don't break your streak!"}`;
          return (
            <div key={idx} className="relative aspect-square overflow-hidden rounded-lg border border-white/10 shadow-[0_4px_16px_rgba(0,0,0,0.4)]">
              <div className="absolute inset-0"><PixelRoom id={v.id} activity={f.activity} opened={f.opened} asleep={f.activity === "sleep"} /></div>
              {f.night && <div className="absolute inset-0 bg-indigo-950/45" style={{ mixBlendMode: "multiply" }} />}
              {f.notified && (
                <div className="sprite-pop absolute inset-x-1 top-1 z-10 rounded-md border bg-white/95 px-1.5 py-1 text-[8px] leading-tight text-neutral-800 shadow"
                  style={{ borderColor: f.followup ? "#c7d2fe" : f.opened ? "#a7f3d0" : "#fecaca" }}>
                  {toast}
                </div>
              )}
              {f.chatting && !f.notified && (
                <div className="absolute inset-x-1 top-1 z-10 rounded-md border border-indigo-200 bg-white/95 px-1.5 py-1 text-[8px] leading-tight text-indigo-900 shadow">💬 {line.text}</div>
              )}
              <div className="absolute bottom-1 left-1 rounded bg-black/45 px-1 text-[8px] font-medium text-white">{meta.emoji} {meta.label}</div>
              <div className="absolute bottom-1 right-1 rounded bg-black/45 px-1 text-[8px] font-medium text-white">{v.name}</div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-[11px] text-zinc-500">
        <span>🔔 nudge</span><span>💬 follow-up / chat</span><span>📱 on the app</span><span>🛏️ asleep</span>
        <span className="ml-auto">
          Showing {featured.length} of {run.result.agentCount} agents · {arm === "variant" ? "contextual nudges land when they're free, and a follow-up checks back in" : "the same 9am ping hits everyone mid-commute"}
        </span>
      </div>
    </div>
  );
}
