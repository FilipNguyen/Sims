// Mubit operational-memory integration.
//
// The notification-writing agent REMEMBERS what actually worked after each A/B run (stored as
// `lesson_scope: "global"` lessons) and RECALLS those lessons before writing the next notification —
// so retention know-how compounds across runs and across sessions. The more simulations you run,
// the smarter the copy gets. No MUBIT_API_KEY → every call is a graceful no-op, so the app is
// unaffected when memory is off.

const AGENT_ID = "retention-lab-notifier"; // the agent whose operational memory this is
const apiKey = () => process.env.MUBIT_API_KEY;
export const memoryAvailable = () => !!apiKey();

// lazily construct the (ESM, server-only) client once
let clientPromise: Promise<{ remember: (o: Record<string, unknown>) => Promise<unknown>; recall: (o: Record<string, unknown>) => Promise<unknown> }> | null = null;
function getClient() {
  if (!clientPromise) {
    clientPromise = import("@mubit-ai/sdk").then(({ Client }) =>
      new Client({
        apiKey: apiKey()!,
        endpoint: process.env.MUBIT_ENDPOINT || "https://api.mubit.ai",
        runId: "retention-lab",
      }) as never,
    );
  }
  return clientPromise;
}

// recall responses are { final_answer, evidence: [{content, score}] } — pull the lesson texts out
function extractLessons(res: unknown): string[] {
  if (!res || typeof res !== "object") return [];
  const r = res as Record<string, unknown>;
  const out: string[] = [];
  const ev = (r.evidence ?? r.results ?? r.items) as Array<Record<string, unknown>> | undefined;
  if (Array.isArray(ev)) for (const e of ev) { const c = e?.content ?? e?.text; if (typeof c === "string" && c.trim()) out.push(c.trim()); }
  if (!out.length && typeof r.final_answer === "string" && r.final_answer.trim()) out.push(r.final_answer.trim());
  return out;
}

/** Recall global lessons relevant to writing this person's notification. */
export async function recallLessons(query: string, limit = 3): Promise<string[]> {
  if (!memoryAvailable()) return [];
  try {
    const client = await getClient();
    const res = await client.recall({ query, agent_id: AGENT_ID, entry_types: ["lesson"], limit });
    return extractLessons(res).slice(0, limit);
  } catch (err) {
    console.warn("[mubit] recall failed:", err instanceof Error ? err.message : err);
    return [];
  }
}

/** Store global lessons learned from a finished A/B run; returns how many landed. */
export async function rememberLessons(lessons: string[], sessionId: string): Promise<number> {
  if (!memoryAvailable() || !lessons.length) return 0;
  let n = 0;
  try {
    const client = await getClient();
    for (const content of lessons) {
      await client.remember({ content, agent_id: AGENT_ID, intent: "lesson", lesson_scope: "global", session_id: sessionId });
      n++;
    }
  } catch (err) {
    console.warn("[mubit] remember failed:", err instanceof Error ? err.message : err);
  }
  return n;
}
