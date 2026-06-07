import type { Agent } from "./types";
import { getSituation } from "./situations";
import { hashSeed } from "./rng";

export interface ChatLine {
  who: "user" | "bot";
  text: string;
}
export interface AgentChat {
  intro: ChatLine[];
  notif: string;
  followup: string;
  reengage: ChatLine[];
}

const FOLLOWUP = [
  "just circling back — hope this evening's been a little gentler on you. 💙",
  "checking in. did today feel any lighter than this morning did?",
  "thinking of you tonight. i'm here if the quiet got loud again.",
];

const BOT = [
  "That sounds really heavy. I'm here — want to tell me more?",
  "I hear you. What's been the hardest part of it?",
  "Thank you for telling me. You're not carrying this alone.",
];
const FOLLOW = [
  "yeah… it's just a lot right now.",
  "i don't even know where to start tbh.",
  "honestly, it helps to say it out loud.",
];
const REENGAGE = [
  "honestly… yeah. that's exactly it.",
  "i needed this nudge today.",
  "ok. i'm here. let's talk.",
];

/** The chat log shown above an agent's head as they talk to the app. */
export function chatFor(agent: Agent): AgentChat {
  const s = getSituation(agent.situationKey);
  const h = hashSeed(agent.id);
  return {
    intro: [
      { who: "user", text: agent.chatLine },
      { who: "bot", text: BOT[h % BOT.length] },
      { who: "user", text: FOLLOW[(h >> 2) % FOLLOW.length] },
    ],
    notif: s.nudge(agent.name),
    followup: `Hey ${agent.name} — ${FOLLOWUP[(h >> 4) % FOLLOWUP.length]}`,
    reengage: [
      { who: "bot", text: s.nudge(agent.name) },
      { who: "user", text: REENGAGE[(h >> 3) % REENGAGE.length] },
    ],
  };
}
