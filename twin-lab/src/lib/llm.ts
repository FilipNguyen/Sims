import Anthropic from "@anthropic-ai/sdk";
import type { Agent } from "./types";

// Prefer the app's own var: the host shell may define an (empty) ANTHROPIC_API_KEY
// that would otherwise shadow ours. Empty strings are falsy, so `||` skips them.
const apiKey = () => process.env.LLM_API_KEY || process.env.ANTHROPIC_API_KEY;

export const llmAvailable = () => !!apiKey();
export const llmModel = () => process.env.LLM_MODEL_NAME || "claude-haiku-4-5";

// Stable across every agent & call in a run — the cacheable prefix. (Haiku's
// prompt-cache floor is ~4096 tokens, so at this length the breakpoint is a
// harmless no-op; it starts paying off only if this brief grows substantially.)
const SYSTEM = `You write push notifications for a wellness, mental-health & astrology companion app.
Write exactly ONE notification, max ~160 characters. No surrounding quotes. At most one tasteful emoji.
Reference the specific thing this person shared so it reads like it came from someone who remembers them — never generic.
Warm, light, human. It should make them want to reopen the app and keep talking. Return only the notification text.`;

let client: Anthropic | null = null;
const getClient = () => (client ??= new Anthropic({ apiKey: apiKey() }));

/** The whole identity the app has on this person — fed to Claude verbatim. */
function identity(agent: Agent): string {
  const p = agent.profile;
  const recent = agent.conversation
    .slice(-4)
    .map((t) => `${t.who === "user" ? agent.name : "App"}: ${t.text}`)
    .join("\n");
  return `${agent.name}, ${agent.age}, in ${p.livesIn} (${p.occupation}, ${p.sign}).
Relationship: ${p.relationship.status}${p.relationship.partner ? ` with ${p.relationship.partner}` : ""}. Best friend: ${p.bestFriend}. Family: ${p.family}.
What's going on: ${agent.label}. In chat they said: "${agent.chatLine}".
Things the app remembers about them: ${p.savedFacts.join("; ")}.
Recent conversation:
${recent}`;
}

async function oneShot(user: string): Promise<string | null> {
  try {
    const msg = await getClient().messages.create({
      model: llmModel(),
      max_tokens: 150,
      system: [{ type: "text", text: SYSTEM, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: user }],
    });
    const block = msg.content.find((b) => b.type === "text");
    return block?.type === "text" ? block.text.trim() || null : null;
  } catch (err) {
    // Never break the run — fall back to the template, but say why on the server.
    if (err instanceof Anthropic.AuthenticationError) console.warn("[llm] auth failed — check LLM_API_KEY in .env.local");
    else if (err instanceof Anthropic.RateLimitError) console.warn("[llm] rate limited — falling back to template");
    else console.warn("[llm] generation failed:", err instanceof Error ? err.message : err);
    return null;
  }
}

/**
 * Live, profile-aware notification copy — the "dynamic notification with embedded
 * intelligence." Returns null (caller falls back to the template) with no key or on
 * failure, so the demo always renders.
 */
export async function writeNotification(agent: Agent, lessons: string[] = []): Promise<string | null> {
  if (!llmAvailable()) return null;
  // operational memory (Mubit): fold in what's re-engaged similar people in past simulations
  const memory = lessons.length
    ? `\n\nLessons from past Retention Lab simulations — what actually re-engaged similar people (apply if relevant):\n- ${lessons.join("\n- ")}`
    : "";
  return oneShot(`Write tonight's FIRST notification for this person.

${identity(agent)}${memory}

It's evening and they're finally free. Gently pull them back into the conversation.`);
}

/** The intelligent, timed follow-up — sent hours later, checks back on the specific thing. */
export async function writeFollowup(agent: Agent): Promise<string | null> {
  if (!llmAvailable()) return null;
  return oneShot(`This person already opened up to the app earlier today. Write a SHORT, caring FOLLOW-UP notification, sent a couple hours later, that checks back on the specific thing they were dealing with (the way a friend would text "how did the interview go?").

${identity(agent)}`);
}
