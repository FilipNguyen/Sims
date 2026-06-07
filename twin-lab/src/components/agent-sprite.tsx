import type { Topic } from "@/lib/types";
import { cn } from "@/lib/ui";

export type SpriteState = "idle" | "using" | "notified" | "reading" | "chatting" | "churned";

const TOPIC_TINT: Record<Topic, string> = {
  mental_health: "bg-indigo-100 ring-indigo-300",
  wellness: "bg-emerald-100 ring-emerald-300",
  astrology: "bg-violet-100 ring-violet-300",
};

const FACE: Record<SpriteState, string> = {
  idle: "🙂",
  using: "🙂",
  notified: "🙂",
  reading: "👀",
  chatting: "😊",
  churned: "😴",
};

export function AgentSprite({ state, name, topic, index }: { state: SpriteState; name: string; topic: Topic; index: number }) {
  const churned = state === "churned";
  const onPhone = state === "reading" || state === "chatting";
  const bubble = state === "notified" || state === "reading" || state === "chatting";

  return (
    <div
      className="sprite-spawn relative flex flex-col items-center"
      style={{ animationDelay: `${Math.min(index * 10, 500)}ms` }}
      title={`${name} — ${state}`}
    >
      {/* notification bubble */}
      <div className={cn("absolute -top-1.5 right-0 z-10", bubble ? "sprite-pop opacity-100" : "opacity-0")}>
        <span className="rounded-full bg-rose-500 px-1 py-0.5 text-[8px] leading-none text-white shadow">🔔</span>
      </div>

      {/* chat bubbles when actively chatting */}
      {state === "chatting" && (
        <>
          <span className="chat-bubble" style={{ animationDelay: "0ms" }}>💬</span>
          <span className="chat-bubble" style={{ animationDelay: "450ms" }}>💬</span>
        </>
      )}

      {/* face / avatar */}
      <div
        className={cn(
          "flex h-9 w-9 items-center justify-center rounded-full text-base ring-2 transition-all duration-500",
          TOPIC_TINT[topic],
          churned ? "opacity-30 grayscale" : "sprite-bob",
        )}
      >
        {FACE[state]}
      </div>

      {/* phone */}
      <div
        className={cn(
          "-mt-0.5 text-[11px] transition-all duration-300",
          churned ? "opacity-10" : onPhone ? "phone-on -translate-y-0.5 opacity-100" : "opacity-40",
        )}
      >
        📱
      </div>

      <div className="max-w-[48px] truncate text-[9px] text-neutral-400">{name}</div>
    </div>
  );
}
