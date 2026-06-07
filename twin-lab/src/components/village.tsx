"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Agent, AgentViz, DayFrame, TestResult } from "@/lib/types";
import { chatFor, type AgentChat } from "@/lib/chatlog";
import { hashSeed } from "@/lib/rng";
import { Button } from "./ui";
import { cn } from "@/lib/ui";

export interface RunData {
  result: TestResult;
  viz: { control: AgentViz[]; variant: AgentViz[] };
  agents: Agent[];
}

const W = 880;
const H = 380;
const N_FEATURED = 16;
const MS_PER_DAY = 1050;
const TICK = 110;
const SPEED = 3.4;

type Mode = "wander" | "chatting" | "glance" | "notified" | "gone";
function modeOf(f: DayFrame): Mode {
  if (!f.active) return "gone";
  if (f.replied) return "chatting";
  if (f.opened) return "glance";
  if (f.notified) return "notified";
  return "wander";
}

const SKIN = ["#f6cfa6", "#e8b48b", "#c98a5b", "#a16a43", "#ffdbac"];
const HAIR = ["#2b2b2b", "#5c3a21", "#a85b2b", "#caa84a", "#1e3a8a", "#6b21a8", "#374151", "#b91c1c"];
const SHIRT = ["#4f46e5", "#16a34a", "#e8590c", "#0891b2", "#db2777", "#ca8a04", "#7c3aed", "#0ea5e9"];
const PANTS = ["#374151", "#1f2937", "#3730a3", "#4b5563"];

function palette(id: string) {
  const h = hashSeed(id);
  return {
    skin: SKIN[h % SKIN.length],
    hair: HAIR[(h >> 3) % HAIR.length],
    shirt: SHIRT[(h >> 6) % SHIRT.length],
    pants: PANTS[(h >> 9) % PANTS.length],
  };
}

function Character({ p, facing, walk, phone, gone }: { p: ReturnType<typeof palette>; facing: 1 | -1; walk: number; phone: boolean; gone: boolean }) {
  const step = walk % 2 === 0;
  return (
    <svg width={32} height={44} viewBox="0 0 32 44" style={{ transform: facing < 0 ? "scaleX(-1)" : undefined, filter: gone ? "grayscale(1)" : undefined, opacity: gone ? 0.3 : 1 }}>
      <ellipse cx={16} cy={42} rx={9} ry={2.5} fill="rgba(0,0,0,0.16)" />
      {/* legs */}
      <rect x={11} y={31} width={4} height={step ? 8 : 6} rx={1.5} fill={p.pants} />
      <rect x={17} y={31} width={4} height={step ? 6 : 8} rx={1.5} fill={p.pants} />
      {/* body */}
      <rect x={9} y={19} width={14} height={14} rx={4} fill={p.shirt} />
      {/* arms */}
      <rect x={6} y={20} width={3.5} height={9} rx={1.75} fill={p.shirt} />
      <rect x={22.5} y={20} width={3.5} height={9} rx={1.75} fill={p.shirt} />
      {/* head */}
      <circle cx={16} cy={12} r={8} fill={p.skin} />
      {/* hair */}
      <path d="M8 12 a8 8 0 0 1 16 0 v-3 a8 8 0 0 0 -16 0 z" fill={p.hair} />
      {/* eyes */}
      <circle cx={13} cy={12.5} r={1} fill="#333" />
      <circle cx={19} cy={12.5} r={1} fill="#333" />
      {/* phone in hand, raised when chatting */}
      {phone && (
        <g>
          <rect x={23} y={6} width={6} height={10} rx={1} fill="#1f2937" />
          <rect x={24} y={7} width={4} height={7} rx={0.5} fill="#7dd3fc" />
        </g>
      )}
    </svg>
  );
}

interface Actor { idx: number; x: number; y: number; tx: number; ty: number; facing: 1 | -1; walk: number }

function newTarget(): { x: number; y: number } {
  return { x: 30 + Math.random() * (W - 60), y: 70 + Math.random() * (H - 110) };
}

export function Village({ run }: { run: RunData }) {
  const { agents, viz } = run;
  const days = run.result.days;
  const [arm, setArm] = useState<"variant" | "control">("variant");
  const [day, setDay] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [, force] = useState(0);
  const actorsRef = useRef<Actor[]>([]);
  const timeRef = useRef(0);

  // pick a legible cast, prioritizing variety of situations
  const featured = useMemo(() => {
    const seen = new Set<string>();
    const order = agents.map((_, i) => i);
    const chosen: number[] = [];
    for (const i of order) {
      const k = agents[i].situationKey;
      if (seen.has(k)) continue;
      seen.add(k);
      chosen.push(i);
      if (chosen.length >= N_FEATURED) break;
    }
    for (const i of order) { if (chosen.length >= N_FEATURED) break; if (!chosen.includes(i)) chosen.push(i); }
    return chosen.slice(0, Math.min(N_FEATURED, agents.length));
  }, [agents]);

  const chats = useMemo(() => new Map(featured.map((i) => [i, chatFor(agents[i])] as const)), [featured, agents]);

  // (re)initialize actors
  useEffect(() => {
    actorsRef.current = featured.map((idx) => {
      const t = newTarget();
      return { idx, x: 30 + Math.random() * (W - 60), y: 70 + Math.random() * (H - 110), tx: t.x, ty: t.y, facing: 1, walk: 0 };
    });
    timeRef.current = 0;
    setDay(0);
    setPlaying(true);
    force((x) => x + 1);
  }, [featured, arm]);

  useEffect(() => {
    if (!playing) return;
    const iv = setInterval(() => {
      timeRef.current += TICK;
      const d = Math.min(days - 1, Math.floor(timeRef.current / MS_PER_DAY));
      for (const a of actorsRef.current) {
        const m = modeOf(viz[arm][a.idx].frames[d]);
        const moving = m === "wander" || m === "notified" || m === "gone";
        if (m === "gone") {
          a.tx = a.x < W / 2 ? -40 : W + 40;
          a.ty = a.y;
        }
        if (moving) {
          const dx = a.tx - a.x;
          const dy = a.ty - a.y;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist < 6 && m !== "gone") {
            const t = newTarget();
            a.tx = t.x;
            a.ty = t.y;
          } else {
            a.x += (dx / dist) * SPEED;
            a.y += (dy / dist) * SPEED;
            a.facing = dx < 0 ? -1 : 1;
            a.walk += 1;
          }
        }
      }
      if (timeRef.current / MS_PER_DAY >= days - 1) setPlaying(false);
      setDay(d);
      force((x) => x + 1);
    }, TICK);
    return () => clearInterval(iv);
  }, [playing, arm, days, viz]);

  const vizArm = viz[arm];
  const activeNow = featured.filter((i) => vizArm[i].frames[day].active).length;
  const chattingNow = featured.filter((i) => vizArm[i].frames[day].replied).length;

  const ended = timeRef.current / MS_PER_DAY >= days - 1;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex overflow-hidden rounded-md border border-neutral-300 text-sm">
          <button className={cn("px-3 py-1.5", arm === "variant" ? "bg-indigo-600 text-white" : "bg-white text-neutral-600")} onClick={() => setArm("variant")}>Contextual world</button>
          <button className={cn("px-3 py-1.5", arm === "control" ? "bg-orange-500 text-white" : "bg-white text-neutral-600")} onClick={() => setArm("control")}>Generic world</button>
        </div>
        <Button onClick={() => (ended ? (timeRef.current = 0, setDay(0), setPlaying(true)) : setPlaying((p) => !p))}>
          {ended ? "↻ Replay" : playing ? "⏸ Pause" : "▶ Play"}
        </Button>
        <div className="text-sm font-medium tnum text-neutral-700">Day {day + 1} / {days}</div>
        <input type="range" min={0} max={days - 1} value={day} onChange={(e) => { setPlaying(false); timeRef.current = Number(e.target.value) * MS_PER_DAY; setDay(Number(e.target.value)); }} className="h-1.5 min-w-[140px] flex-1 cursor-pointer accent-indigo-600" />
        <div className="text-xs tnum text-neutral-600"><b className="text-neutral-900">{activeNow}</b>/{featured.length} active · <span className="text-emerald-600">{chattingNow} chatting</span></div>
      </div>

      <div className="grass relative mx-auto max-w-full overflow-hidden rounded-xl border border-emerald-700/30" style={{ width: W, height: H }}>
        {actorsRef.current.map((a) => {
          const v = vizArm[a.idx];
          const f = v.frames[day];
          const m = modeOf(f);
          const p = palette(v.id);
          const chat = chats.get(a.idx)!;
          const phone = m === "chatting" || m === "glance";
          const lines = f.notified ? chat.reengage : chat.intro;
          const line = lines[Math.floor(timeRef.current / 750) % lines.length];
          const bub = a.y < 130 ? "top-[46px]" : "bottom-[46px]";
          return (
            <div key={a.idx} className="absolute" style={{ left: a.x, top: a.y, transform: "translate(-50%, -100%)", transition: `left ${TICK}ms linear, top ${TICK}ms linear`, zIndex: Math.round(a.y) }}>
              {/* speech bubble */}
              {m === "chatting" && (
                <div className={cn("sprite-pop absolute left-1/2 w-44 -translate-x-1/2", bub)}>
                  <div className={cn("rounded-lg border px-2 py-1 text-[10px] leading-snug shadow-sm", line.who === "bot" ? "border-indigo-200 bg-indigo-50 text-indigo-900" : "border-neutral-200 bg-white text-neutral-700")}>
                    <span className="font-semibold">{line.who === "bot" ? "App: " : ""}</span>{line.text}
                  </div>
                </div>
              )}
              {/* glance bubble */}
              {m === "glance" && (
                <div className={cn("absolute left-1/2 -translate-x-1/2 rounded-full bg-white/90 px-1.5 text-[10px] shadow", bub)}>👀</div>
              )}
              {/* notification card (popped, often ignored) */}
              {m === "notified" && (
                <div className={cn("sprite-pop absolute left-1/2 w-40 -translate-x-1/2", bub)}>
                  <div className="rounded-lg border border-rose-200 bg-white px-2 py-1 text-[9px] leading-snug text-neutral-700 shadow">
                    <span className="font-semibold text-rose-600">🔔 {arm === "variant" ? "" : "Reminder"}</span> {arm === "variant" ? chat.notif : "Don't break your streak!"}
                  </div>
                </div>
              )}
              <Character p={p} facing={a.facing} walk={a.walk} phone={phone} gone={m === "gone"} />
              <div className="-mt-0.5 text-center text-[9px] font-medium text-neutral-700 drop-shadow-[0_1px_0_rgba(255,255,255,0.6)]">{v.name}</div>
            </div>
          );
        })}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-[11px] text-neutral-500">
        <span>📱 chatting with the app</span><span>👀 glanced</span><span>🔔 notification</span><span>😴 churned (greyed out)</span>
        <span className="ml-auto">
          Showing {featured.length} of {run.result.agentCount} agents · {arm === "variant" ? "contextual nudges pull people back into conversation" : "generic pings get ignored and people drift away"}
        </span>
      </div>
    </div>
  );
}
