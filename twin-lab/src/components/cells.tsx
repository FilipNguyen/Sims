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
const MS_PER_HOUR = 230;

const SKIN = ["#f6cfa6", "#e8b48b", "#c98a5b", "#a16a43", "#ffdbac"];
const HAIR = ["#2b2b2b", "#5c3a21", "#a85b2b", "#caa84a", "#1e3a8a", "#6b21a8", "#374151", "#b91c1c"];
const SHIRT = ["#4f46e5", "#16a34a", "#e8590c", "#0891b2", "#db2777", "#ca8a04", "#7c3aed", "#0ea5e9"];

function palette(id: string) {
  const h = hashSeed(id);
  return { skin: SKIN[h % SKIN.length], hair: HAIR[(h >> 3) % HAIR.length], shirt: SHIRT[(h >> 6) % SHIRT.length] };
}

function Character({ id, phone, asleep }: { id: string; phone: boolean; asleep: boolean }) {
  const p = palette(id);
  return (
    <svg width={34} height={46} viewBox="0 0 34 46" style={{ opacity: asleep ? 0.6 : 1 }}>
      <ellipse cx={17} cy={44} rx={9} ry={2.5} fill="rgba(0,0,0,0.16)" />
      <rect x={12} y={32} width={4} height={8} rx={1.5} fill="#3730a3" />
      <rect x={18} y={32} width={4} height={8} rx={1.5} fill="#3730a3" />
      <rect x={10} y={20} width={14} height={14} rx={4} fill={p.shirt} />
      <rect x={7} y={21} width={3.5} height={9} rx={1.75} fill={p.shirt} />
      <rect x={23.5} y={21} width={3.5} height={9} rx={1.75} fill={p.shirt} />
      <circle cx={17} cy={13} r={8} fill={p.skin} />
      <path d="M9 13 a8 8 0 0 1 16 0 v-3 a8 8 0 0 0 -16 0 z" fill={p.hair} />
      {asleep ? (
        <>
          <path d="M12 13 q1.5 1.5 3 0" stroke="#333" strokeWidth={0.8} fill="none" />
          <path d="M19 13 q1.5 1.5 3 0" stroke="#333" strokeWidth={0.8} fill="none" />
        </>
      ) : (
        <>
          <circle cx={14} cy={13.5} r={1} fill="#333" />
          <circle cx={20} cy={13.5} r={1} fill="#333" />
        </>
      )}
      {phone && (
        <g>
          <rect x={24} y={7} width={6} height={10} rx={1} fill="#1f2937" />
          <rect x={25} y={8} width={4} height={7} rx={0.5} fill="#7dd3fc" />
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
          return (
            <div key={idx} className="relative aspect-square overflow-hidden rounded-lg border border-black/5 shadow-sm" style={{ backgroundColor: meta.bg }}>
              {/* night tint */}
              {f.night && <div className="absolute inset-0 bg-indigo-950/55" />}
              {/* room prop */}
              <div className="absolute right-1 top-1 text-lg opacity-40">{f.night ? "🌙" : meta.room}</div>
              {/* notification toast */}
              {f.notified && (
                <div className="sprite-pop absolute inset-x-1 top-1 z-10 rounded-md border bg-white/95 px-1.5 py-1 text-[8px] leading-tight shadow"
                  style={{ borderColor: f.opened ? "#a7f3d0" : "#fecaca" }}>
                  <span className="font-semibold text-rose-600">🔔</span> {arm === "variant" ? chat.notif : "Don't break your streak!"}
                </div>
              )}
              {/* chat bubble when actively talking */}
              {f.chatting && !f.notified && (
                <div className="absolute inset-x-1 top-1 z-10 rounded-md border border-indigo-200 bg-white/95 px-1.5 py-1 text-[8px] leading-tight text-indigo-900 shadow">
                  💬 {line.text}
                </div>
              )}
              {/* character */}
              <div className="absolute inset-x-0 bottom-5 flex justify-center">
                <Character id={v.id} phone={f.opened} asleep={f.activity === "sleep"} />
              </div>
              {/* activity chip */}
              <div className="absolute bottom-1 left-1 rounded bg-white/85 px-1 text-[8px] font-medium text-neutral-600">{meta.emoji} {meta.label}</div>
              {/* name */}
              <div className="absolute bottom-1 right-1 rounded bg-black/30 px-1 text-[8px] font-medium text-white">{v.name}</div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-[11px] text-neutral-500">
        <span>🛏️ asleep</span><span>💻 at work</span><span>🛋️ relaxing</span><span>📱 on the app</span><span>🔔 notification</span>
        <span className="ml-auto">
          Showing {featured.length} of {run.result.agentCount} agents · {arm === "variant" ? "contextual nudges arrive when they're free — they pick up the phone" : "9am pings arrive mid-commute — ignored"}
        </span>
      </div>
    </div>
  );
}
