"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { Agent, AgentViz, HourFrame, TestResult } from "@/lib/types";
import { ACTIVITY_META } from "@/lib/activities";
import { chatFor, type AgentChat, type ChatLine } from "@/lib/chatlog";
import { PixelRoom } from "./pixel-room";
import { Button } from "./ui";
import { cn } from "@/lib/ui";

export interface RunData {
  result: TestResult;
  viz: { control: AgentViz[]; variant: AgentViz[] };
  agents: Agent[];
}

const N_FEATURED = 16;
const BASE_MS_PER_HOUR = 850; // slow, calm timelapse (scrub or speed-up if you want faster)
const TOAST_MS = 3600;        // a notification lingers long enough to actually read
const MSG_MS = 1500;          // cadence of the streaming back-and-forth chat
const SPEEDS = [0.5, 1, 2] as const;

function clockFrac(t: number) {
  const day = Math.floor(t / 24) + 1;
  const hod = t % 24;
  const hh = Math.floor(hod);
  const mm = Math.floor((hod - hh) * 60);
  return `Day ${day} · ${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}`;
}

// 0 = full daylight … ~0.6 = deep night, with smooth dawn (5–7) and dusk (18–21) ramps.
function darkness(hod: number) {
  if (hod >= 7 && hod < 18) return 0;
  if (hod >= 5 && hod < 7) return 0.6 * (1 - (hod - 5) / 2);
  if (hod >= 18 && hod < 21) return 0.6 * ((hod - 18) / 3);
  return 0.6;
}

/** One agent's living room + the ephemeral notification/chat overlays that play out over real time. */
function Cell({ v, agent, chat, arm, hour, dark }: { v: AgentViz; agent: Agent; chat: AgentChat; arm: "variant" | "control"; hour: number; dark: number }) {
  const f: HourFrame = v.frames[hour];
  const meta = ACTIVITY_META[f.activity];
  const [toast, setToast] = useState<{ text: string; kind: "followup" | "opened" | "missed" } | null>(null);
  const [msgs, setMsgs] = useState<ChatLine[]>([]);
  const toastTimer = useRef<number | undefined>(undefined);

  // notification lingers ~3.6s (independent of timelapse speed) so it's readable
  useEffect(() => {
    if (!f.notified) return;
    const text = f.followup ? chat.followup : arm === "variant" ? chat.notif : "Don't break your streak!";
    const kind = f.followup ? "followup" : f.opened ? "opened" : "missed";
    window.clearTimeout(toastTimer.current);
    setToast({ text, kind });
    toastTimer.current = window.setTimeout(() => setToast(null), TOAST_MS);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hour, arm]);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  // while they're on the phone, reveal the back-and-forth one message at a time
  useEffect(() => {
    if (!f.opened) { setMsgs([]); return; }
    const seq: ChatLine[] = f.chatting ? (agent.conversation as ChatLine[]) : chat.intro;
    if (!seq.length) { setMsgs([]); return; }
    let i = 0;
    setMsgs([seq[0]]);
    const id = window.setInterval(() => {
      i = (i + 1) % seq.length;
      setMsgs((prev) => [...prev, seq[i]].slice(-2));
    }, MSG_MS);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [f.opened, f.chatting]);

  const toastBorder = toast?.kind === "followup" ? "#e6c178" : toast?.kind === "opened" ? "#d9a441" : "#a8a29e";

  return (
    <div className="group relative aspect-square overflow-hidden rounded-xl border border-amber-200/10 shadow-[0_4px_16px_rgba(0,0,0,0.45)] transition-colors hover:border-amber-300/30">
      <div className="absolute inset-0"><PixelRoom id={v.id} activity={f.activity} opened={f.opened} asleep={f.activity === "sleep"} night={f.night} /></div>
      {/* graded day/night — eases between hours instead of a hard flip */}
      <div className="pointer-events-none absolute inset-0 transition-opacity duration-700 ease-in-out" style={{ background: "radial-gradient(130% 95% at 50% 115%, rgba(36,24,10,0.35), rgba(10,7,3,0.92))", opacity: dark }} />

      {/* overlays: notification on top, the live chat thread under it */}
      <div className="absolute inset-x-1 top-1 z-10 space-y-1">
        {toast && (
          <div className="sprite-pop rounded-md border bg-[#fbf7ee] px-1.5 py-1 text-[8px] leading-tight text-neutral-800 shadow" style={{ borderColor: toastBorder }}>
            {f.followup ? "💬 " : "🔔 "}{toast.text}
          </div>
        )}
        {msgs.map((m, i) => (
          <div key={`${hour}-${i}-${m.who}`} className={cn("sprite-pop flex", m.who === "user" ? "justify-end" : "justify-start")}>
            <span className={cn("max-w-[88%] rounded-md px-1.5 py-0.5 text-[8px] leading-snug shadow line-clamp-2",
              m.who === "user" ? "bg-[#d9a441] text-stone-900" : "bg-stone-100 text-stone-800")}>
              {m.text}
            </span>
          </div>
        ))}
      </div>

      <div className="absolute inset-x-0 bottom-0 z-10 flex items-center justify-between gap-1 bg-gradient-to-t from-black/80 via-black/35 to-transparent px-1.5 pb-1 pt-4 text-[9px] font-medium text-amber-50/95">
        <span className="truncate">{v.name}</span>
        <span className="shrink-0 opacity-80">{meta.emoji} {meta.label}</span>
      </div>
    </div>
  );
}

export function AgentCells({ run }: { run: RunData }) {
  const { agents, viz } = run;
  const hours = run.result.hours;
  const [arm, setArm] = useState<"variant" | "control">("variant");
  const [hour, setHour] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);

  const tRef = useRef(0); // fractional simulated hour
  const rafRef = useRef<number | undefined>(undefined);
  const lastRef = useRef(0);
  const rangeRef = useRef<HTMLInputElement>(null);
  const clockRef = useRef<HTMLSpanElement>(null);

  const featured = useMemo(() => {
    const seen = new Set<string>();
    const order = agents.map((_, i) => i);
    const chosen: number[] = [];
    for (const i of order) { const k = agents[i].situationKey; if (seen.has(k)) continue; seen.add(k); chosen.push(i); if (chosen.length >= N_FEATURED) break; }
    for (const i of order) { if (chosen.length >= N_FEATURED) break; if (!chosen.includes(i)) chosen.push(i); }
    return chosen.slice(0, Math.min(N_FEATURED, agents.length));
  }, [agents]);

  const chats = useMemo(() => new Map(featured.map((i) => [i, chatFor(agents[i])] as const)), [featured, agents]);

  // reset when a new run arrives
  useEffect(() => {
    tRef.current = 0; setHour(0); setPlaying(true);
    if (rangeRef.current) rangeRef.current.value = "0";
    if (clockRef.current) clockRef.current.textContent = clockFrac(0);
  }, [run]);

  // Smooth clock via rAF: advances fractional time and writes the slider + clock straight to the DOM
  // (no per-frame React render). Only the integer `hour` is lifted to state, so cells re-render once
  // per simulated hour while time itself glides.
  useEffect(() => {
    if (!playing) return;
    let active = true;
    lastRef.current = 0;
    const msPerHour = BASE_MS_PER_HOUR / speed;
    const tick = (ts: number) => {
      if (!active) return;
      if (!lastRef.current) lastRef.current = ts;
      const dt = ts - lastRef.current;
      lastRef.current = ts;
      const t = Math.min(hours - 1, tRef.current + dt / msPerHour);
      tRef.current = t;
      if (rangeRef.current) rangeRef.current.value = String(t);
      if (clockRef.current) clockRef.current.textContent = clockFrac(t);
      setHour((p) => (p !== Math.floor(t) ? Math.floor(t) : p));
      if (t >= hours - 1) { setPlaying(false); return; }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { active = false; if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [playing, hours, speed]);

  const ended = hour >= hours - 1;
  const dark = darkness(hour % 24);

  const reEngagedSoFar = featured.filter((i) => viz[arm][i].frames.slice(0, hour + 1).some((f) => f.notified && f.opened)).length;
  const chattingNow = featured.filter((i) => viz[arm][i].frames[hour].chatting).length;

  function scrub(v: number) {
    setPlaying(false);
    tRef.current = v;
    if (clockRef.current) clockRef.current.textContent = clockFrac(v);
    setHour(Math.floor(v));
  }
  function toggle() {
    if (ended) {
      tRef.current = 0; setHour(0);
      if (rangeRef.current) rangeRef.current.value = "0";
      setPlaying(true);
    } else setPlaying((p) => !p);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="inline-flex overflow-hidden rounded-lg border border-amber-200/10 text-sm">
          <button className={cn("px-3 py-1.5 transition-colors", arm === "variant" ? "bg-[#d9a441] text-stone-900" : "bg-white/5 text-stone-400 hover:text-stone-200")} onClick={() => setArm("variant")}>Contextual &amp; well-timed</button>
          <button className={cn("px-3 py-1.5 transition-colors", arm === "control" ? "bg-stone-600 text-white" : "bg-white/5 text-stone-400 hover:text-stone-200")} onClick={() => setArm("control")}>Generic at 9am</button>
        </div>
        <Button onClick={toggle}>{ended ? "↻ Replay" : playing ? "⏸ Pause" : "▶ Play"}</Button>
        <div className="inline-flex overflow-hidden rounded-lg border border-amber-200/10 text-xs">
          {SPEEDS.map((s) => (
            <button key={s} onClick={() => setSpeed(s)} className={cn("px-2 py-1.5 tnum transition-colors", speed === s ? "bg-amber-400/20 text-amber-200" : "bg-white/5 text-stone-400 hover:text-stone-200")}>{s}×</button>
          ))}
        </div>
        <span ref={clockRef} className="w-28 text-sm font-medium tnum text-stone-300">{clockFrac(0)}</span>
        <input ref={rangeRef} type="range" min={0} max={hours - 1} step={0.05} defaultValue={0} onChange={(e) => scrub(Number(e.target.value))} className="h-1.5 min-w-[120px] flex-1 cursor-pointer accent-[#d9a441]" />
        <div className="text-xs tnum text-stone-400"><b className="text-amber-300">{reEngagedSoFar}</b>/{featured.length} re-engaged · <span className="text-amber-200">{chattingNow} chatting</span></div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
        {featured.map((idx) => (
          <Cell key={idx} v={viz[arm][idx]} agent={agents[idx]} chat={chats.get(idx)!} arm={arm} hour={hour} dark={dark} />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 text-[11px] text-stone-500">
        <span>🔔 nudge</span><span>💬 chatting back &amp; forth</span><span>📱 on the app</span><span>🛏️ asleep</span>
        <span className="ml-auto">Showing {featured.length} of {run.result.agentCount} agents · {arm === "variant" ? "contextual nudges land when they're free, and a follow-up checks back in" : "the same 9am ping hits everyone mid-commute"}</span>
      </div>
    </div>
  );
}
