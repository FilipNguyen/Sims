import type { Agent } from "./types";

export const llmAvailable = () => !!process.env.LLM_API_KEY;

/**
 * Live, profile-aware notification copy — the "dynamic notification with embedded
 * intelligence." Feeds the agent's full identity (situation, relationships, family,
 * saved facts, what they actually said) to a cloud LLM and returns one personalized
 * push. Returns null with no API key, so the caller falls back to the template.
 */
export async function writeNotification(agent: Agent): Promise<string | null> {
  if (!process.env.LLM_API_KEY) return null;
  try {
    const { default: OpenAI } = await import("openai");
    const client = new OpenAI({ apiKey: process.env.LLM_API_KEY, baseURL: process.env.LLM_BASE_URL || undefined });
    const p = agent.profile;
    const resp = await client.chat.completions.create({
      model: process.env.LLM_MODEL_NAME || "gpt-4o-mini",
      temperature: 0.8,
      messages: [
        { role: "system", content: "You write ONE warm, specific push notification (max ~160 chars) for a wellness, mental-health & astrology companion app. Reference what this user actually shared so it feels personal, not generic. Return only the notification text." },
        { role: "user", content: `User ${agent.name}, ${agent.age}. Situation: ${agent.label}. They told the app: "${agent.chatLine}". Best friend: ${p.bestFriend}. Family: ${p.family}. Things they've saved: ${p.savedFacts.join("; ")}. Write a notification that gently pulls them back into a conversation tonight.` },
      ],
    });
    return (resp.choices[0]?.message?.content || "").trim() || null;
  } catch {
    return null;
  }
}
