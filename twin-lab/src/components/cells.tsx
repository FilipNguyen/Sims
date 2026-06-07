"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Agent, AgentViz, TestResult } from "@/lib/types";
import { ACTIVITY_META, clockLabel } from "@/lib/activities";
import { chatFor } from "@/lib/chatlog";
import { hashSeed } from "@/lib/rng";
import { Button } from "./ui";
import { cn } from "@/lib/ui";

export interface RunData {
  result: TestResult;
  viz: { control: AgentViz[]; variant: AgentViz[] };
  agents: Agent[];
}

const N_FEATURED = 24;
const MS_PER_HOUR = 240;

const SKIN = ["#f6cfa6", "#e8b48b", "#c98a5b", "#a16a43", "#ffdbac"];
const SKIN_LT = ["#ffe6cb", "#f6cdac", "#dba878", "#c08a5e", "#ffeede"];
const HAIR = ["#2b2b2b", "#5c3a21", "#a85b2b", "#caa84a", "#1e3a8a", "#6b21a8", "#374151", "#b91c1c"];
const SHIRT = ["#4f46e5", "#16a34a", "#e8590c", "#0891b2", "#db2777", "#ca8a04", "#7c3aed", "#0ea5e9"];
const SHIRT_LT = ["#6d66f0", "#34c75e", "#fb7a3c", "#22b8e0", "#ef5aa0", "#e6b53a", "#9a5cf0", "#3bbef0"];

function palette(id: string) {
  const h = hashSeed(id);
  return {
    skin: SKIN[h % SKIN.length], skinLt: SKIN_LT[h % SKIN_LT.length],
    hair: HAIR[(h >> 3) % HAIR.length],
    shirt: SHIRT[(h >> 6) % SHIRT.length], shirtLt: SHIRT_LT[(h >> 6) % SHIRT_LT.length],
  };
}

function Character({ id, phone, asleep }: { id: string; phone: boolean; asleep: boolean }) {
  const p = palette(id);
  const g = "g" + id.replace(/[^a-z0-9]/gi, "");
  return (
    <svg width={42} height={54} viewBox="0 0 42 54" style={{ opacity: asleep ? 0.7 : 1 }}>
      <defs>
        <linearGradient id={g + "s"} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={p.shirtLt} /><stop offset="1" stopColor={p.shirt} />
        </linearGradient>
        <radialGradient id={g + "h"} cx="0.4" cy="0.32" r="0.85">
          <stop offset="0" stopColor={p.skinLt} /><stop offset="1" stopColor={p.skin} />
        </radialGradient>
      </defs>
      <ellipse cx={21} cy={51} rx={11} ry={3} fill="rgba(0,0,0,0.14)" />
      <path d="M17 37 q0 6 -1 9 q3 1.4 4.5 0 q0 -5 0.5 -9 z" fill="#3f3f5e" />
      <path d="M25 37 q0 6 1 9 q-3 1.4 -4.5 0 q0 -5 -0.5 -9 z" fill="#3f3f5e" />
      <path d="M13 25 q8 -5 16 0 q2.5 8 0.5 15 q-8 3.5 -17 0 q-2 -7.5 0.5 -15 z" fill={`url(#${g}s)`} />
      <path d="M13 26 q-3.5 5 -2.5 12" stroke={p.shirt} strokeWidth={4.5} strokeLinecap="round" fill="none" />
      <path d="M29 26 q3.5 5 2.5 12" stroke={p.shirt} strokeWidth={4.5} strokeLinecap="round" fill="none" />
      <circle cx={21} cy={15} r={9.5} fill={`url(#${g}h)`} />
      <path d="M11.5 15 a9.5 9.5 0 0 1 19 0 q-2.5 -11 -9.5 -11 q-7 0 -9.5 11 z" fill={p.hair} />
      {asleep ? (
        <>
          <path d="M16 15 q1.6 1.3 3.2 0" stroke="#5b5b6b" strokeWidth={1} fill="none" />
          <path d="M23 15 q1.6 1.3 3.2 0" stroke="#5b5b6b" strokeWidth={1} fill="none" />
        </>
      ) : (
        <>
          <circle cx={17.4} cy={15} r={1.2} fill="#3b3b46" />
          <circle cx={24.6} cy={15} r={1.2} fill="#3b3b46" />
          <path d="M18.5 18.6 q2.5 1.7 5 0" stroke="#c08573" strokeWidth={1} fill="none" />
        </>
      )}
      {phone && (
        <g>
          <rect x={29} y={10} width={7.5} height={12} rx={1.8} fill="#1f2937" />
          <rect x={30.2} y={11.4} width={5} height={8} rx={1} fill="#7dd3fc" />
        </g>
      )}
    </svg>
  );
}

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
        <div className="inline-flex overflow-hidden rounded-md border border-neutral-300 text-sm">
          <button className={cn("px-3 py-1.5", arm === "variant" ? "bg-indigo-600 text-white" : "bg-white text-neutral-600")} onClick={() => setArm("variant")}>Contextual & well-timed</button>
          <button className={cn("px-3 py-1.5", arm === "control" ? "bg-orange-500 text-white" : "bg-white text-neutral-600")} onClick={() => setArm("control")}>Generic at 9am</button>
        </div>
        <Button onClick={() => (ended ? (timeRef.current = 0, setHour(0), setPlaying(true)) : setPlaying((p) => !p))}>
          {ended ? "↻ Replay" : playing ? "⏸ Pause" : "▶ Play"}
        </Button>
        <div className="w-32 text-sm font-medium tnum text-neutral-700">{clockLabel(hour)}</div>
        <input type="range" min={0} max={hours - 1} value={hour} onChange={(e) => { setPlaying(false); setHour(Number(e.target.value)); }} className="h-1.5 min-w-[140px] flex-1 cursor-pointer accent-indigo-600" />
        <div className="text-xs tnum text-neutral-600"><b className="text-indigo-700">{reEngagedSoFar}</b>/{featured.length} re-engaged · <span className="text-emerald-600">{chattingNow} chatting</span></div>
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
            <div key={idx} className="relative aspect-square overflow-hidden rounded-lg border border-black/5 shadow-sm" style={{ backgroundColor: meta.bg }}>
              {f.night && <div className="absolute inset-0 bg-indigo-950/55" />}
              <div className="absolute right-1 top-1 text-lg opacity-40">{f.night ? "🌙" : meta.room}</div>
              {f.notified && (
                <div className="sprite-pop absolute inset-x-1 top-1 z-10 rounded-md border bg-white/95 px-1.5 py-1 text-[8px] leading-tight shadow"
                  style={{ borderColor: f.followup ? "#c7d2fe" : f.opened ? "#a7f3d0" : "#fecaca" }}>
                  {toast}
                </div>
              )}
              {f.chatting && !f.notified && (
                <div className="absolute inset-x-1 top-1 z-10 rounded-md border border-indigo-200 bg-white/95 px-1.5 py-1 text-[8px] leading-tight text-indigo-900 shadow">💬 {line.text}</div>
              )}
              <div className="absolute inset-x-0 bottom-5 flex justify-center">
                <Character id={v.id} phone={f.opened} asleep={f.activity === "sleep"} />
              </div>
              <div className="absolute bottom-1 left-1 rounded bg-white/85 px-1 text-[8px] font-medium text-neutral-600">{meta.emoji} {meta.label}</div>
              <div className="absolute bottom-1 right-1 rounded bg-black/30 px-1 text-[8px] font-medium text-white">{v.name}</div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-[11px] text-neutral-500">
        <span>🔔 nudge</span><span>💬 follow-up / chat</span><span>📱 on the app</span><span>🛏️ asleep</span>
        <span className="ml-auto">
          Showing {featured.length} of {run.result.agentCount} agents · {arm === "variant" ? "contextual nudges land when they're free, and a follow-up checks back in" : "the same 9am ping hits everyone mid-commute"}
        </span>
      </div>
    </div>
  );
}
