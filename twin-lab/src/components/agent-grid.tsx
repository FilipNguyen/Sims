import type { AgentViz } from "@/lib/types";
import { AgentSprite, type SpriteState } from "./agent-sprite";
import { cn } from "@/lib/ui";

export function frameState(agent: AgentViz, day: number): SpriteState {
  const f = agent.frames[Math.min(day, agent.frames.length - 1)];
  if (!f.active) return "churned";
  if (f.replied) return "chatting";
  if (f.opened) return "reading";
  if (f.notified) return "notified";
  if (f.engaged) return "using";
  return "idle";
}

export function AgentGrid({
  agents, day, title, subtitle, accent,
}: {
  agents: AgentViz[];
  day: number;
  title: string;
  subtitle: string;
  accent: "indigo" | "orange";
}) {
  const active = agents.filter((a) => a.frames[Math.min(day, a.frames.length - 1)].active).length;
  const chatting = agents.filter((a) => a.frames[Math.min(day, a.frames.length - 1)].replied).length;
  const ring = accent === "indigo" ? "border-indigo-200" : "border-orange-200";
  const dot = accent === "indigo" ? "bg-indigo-500" : "bg-orange-500";

  return (
    <div className={cn("rounded-xl border bg-white p-3", ring)}>
      <div className="mb-2 flex items-baseline justify-between">
        <div>
          <div className="flex items-center gap-1.5 text-sm font-semibold text-neutral-800">
            <span className={cn("h-2 w-2 rounded-full", dot)} /> {title}
          </div>
          <div className="text-[11px] text-neutral-500">{subtitle}</div>
        </div>
        <div className="text-right text-xs tnum text-neutral-600">
          <div><b className="text-neutral-900">{active}</b>/{agents.length} active</div>
          <div className="text-emerald-600">{chatting} chatting now</div>
        </div>
      </div>
      <div className="grid grid-cols-10 gap-x-1 gap-y-2">
        {agents.map((a, i) => (
          <AgentSprite key={a.id} index={i} name={a.name} topic={a.topic} state={frameState(a, day)} />
        ))}
      </div>
    </div>
  );
}
