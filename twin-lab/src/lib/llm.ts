import type { Twin, Strategy, Motivation, Problem } from "./types";
import { describeTwin } from "./generator";
import { hashSeed, clamp01 } from "./rng";

export interface NotificationDraft {
  title: string;
  body: string;
  rationale: string;
}

/** A cloud-powered, in-character reaction from a twin "agent" to a notification. */
export interface AgentReaction {
  opened: boolean;
  sentiment: number; // -1..1
  reasoning: string; // why they reacted that way, in their own voice
}

export interface LlmProvider {
  readonly mode: "offline" | "cloud";
  draftNotification(input: { twin: Twin; strategy: Strategy }): Promise<NotificationDraft>;
  reactInCharacter(input: { twin: Twin; title: string; body: string }): Promise<AgentReaction>;
}

// ---- offline copy templates -------------------------------------------------

const TITLE: Record<Strategy["tone"], string> = {
  warm: "A small moment for you",
  coach: "2 minutes. Let's go.",
  clinical: "Your daily check-in",
  playful: "psst… your turn 👋",
  stoic: "One small action.",
  cheerleader: "You've so got this! 🎉",
};
const GOAL: Record<Motivation, string> = {
  weight_loss: "your weight-loss goal",
  stress_relief: "feeling less wound-up",
  better_sleep: "sleeping through the night",
  fitness: "getting strong again",
  mindfulness: "staying present",
  habit_building: "keeping your streak alive",
  nutrition: "eating a little better",
  energy: "beating the 3pm slump",
};
const PROBLEM: Record<Problem, string> = {
  low_motivation: "the motivation dips you mentioned",
  time_poor: "your packed schedule",
  anxiety: "the noisy-head days",
  insomnia: "those 2am wake-ups",
  plateau: "the plateau you're pushing through",
  loneliness: "doing this solo",
  chronic_pain: "the rough pain days",
  burnout: "running on empty",
};

export class MockProvider implements LlmProvider {
  readonly mode = "offline" as const;

  async draftNotification({ twin, strategy }: { twin: Twin; strategy: Strategy }): Promise<NotificationDraft> {
    const goal = GOAL[twin.primaryMotivation];
    const problem = PROBLEM[twin.primaryProblem];
    const variant = hashSeed(twin.id, strategy.id) % 2;
    let body: string;
    if (strategy.personalizationDepth === 0) {
      body = variant === 0 ? "Two quiet minutes for yourself — that's all today asks." : "A tiny reset is waiting whenever you are.";
    } else if (strategy.personalizationDepth === 1) {
      body = variant === 0 ? `Two minutes toward ${goal} — want to start now?` : `Small step, big streak: a moment for ${goal}?`;
    } else {
      body = variant === 0 ? `Thinking about ${problem}. One tiny step toward ${goal} — ready?` : `Remember ${problem}? Two minutes toward ${goal} can shift the day.`;
    }
    return {
      title: TITLE[strategy.tone],
      body,
      rationale: `${strategy.tone} tone for a ${twin.emotionalState} ${twin.lifeContext.replace("_", " ")}; depth ${strategy.personalizationDepth}; timed via ${strategy.timingPolicy}, every ${strategy.cadenceDays}d.`,
    };
  }

  async reactInCharacter({ twin, title }: { twin: Twin; title: string; body: string }): Promise<AgentReaction> {
    const r = (hashSeed(twin.id, title) % 1000) / 1000;
    const opened = r < clamp01(twin.traits.engagementPropensity * 0.8 + 0.1);
    return {
      opened,
      sentiment: clamp01(twin.traits.positivityBaseline) * 2 - 1,
      reasoning: opened
        ? `As someone feeling ${twin.emotionalState}, this landed — it spoke to ${PROBLEM[twin.primaryProblem]}.`
        : `Too much going on right now; ${twin.lifeContext.replace("_", " ")} life means I scrolled past it.`,
    };
  }
}

// ---- cloud OpenAI-compatible provider ---------------------------------------

function parseJson<T>(raw: string, fallback: T): T {
  const m = raw.match(/\{[\s\S]*\}/);
  if (m) {
    try {
      return JSON.parse(m[0]) as T;
    } catch {
      /* fall through */
    }
  }
  return fallback;
}

export class CloudProvider implements LlmProvider {
  readonly mode = "cloud" as const;
  private model: string;
  private clientPromise: Promise<import("openai").default>;

  constructor() {
    this.model = process.env.LLM_MODEL_NAME || "gpt-4o-mini";
    this.clientPromise = import("openai").then(
      (m) => new m.default({ apiKey: process.env.LLM_API_KEY!, baseURL: process.env.LLM_BASE_URL || undefined }),
    );
  }

  async draftNotification({ twin, strategy }: { twin: Twin; strategy: Strategy }): Promise<NotificationDraft> {
    const client = await this.clientPromise;
    const user = [
      describeTwin(twin),
      `Character limit: ${strategy.maxLength}.`,
      strategy.personalizationDepth >= 2 ? `Recent chat:\n${twin.conversation.map((t) => `${t.role}: ${t.text}`).join("\n")}` : "",
    ].join("\n");
    const resp = await client.chat.completions.create({
      model: this.model,
      temperature: 0.8,
      messages: [
        { role: "system", content: strategy.systemPrompt },
        { role: "user", content: user },
      ],
    });
    return parseJson<NotificationDraft>(resp.choices[0]?.message?.content ?? "", {
      title: "Check-in",
      body: (resp.choices[0]?.message?.content ?? "").slice(0, strategy.maxLength),
      rationale: "(model freeform)",
    });
  }

  async reactInCharacter({ twin, title, body }: { twin: Twin; title: string; body: string }): Promise<AgentReaction> {
    const client = await this.clientPromise;
    const resp = await client.chat.completions.create({
      model: this.model,
      temperature: 0.7,
      messages: [
        { role: "system", content: `Roleplay this exact person and decide how they react to a push notification. Person:\n${describeTwin(twin)}\nReturn STRICT JSON {"opened": boolean, "sentiment": number (-1..1), "reasoning": string in first person}.` },
        { role: "user", content: `Notification — title: "${title}", body: "${body}". Do you open it?` },
      ],
    });
    return parseJson<AgentReaction>(resp.choices[0]?.message?.content ?? "", { opened: false, sentiment: 0, reasoning: "(no parse)" });
  }
}

export function getProvider(): LlmProvider {
  return process.env.LLM_API_KEY ? new CloudProvider() : new MockProvider();
}
