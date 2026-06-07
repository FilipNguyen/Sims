import type { Twin, Strategy, Notification } from "./types";
import type { LlmProvider } from "./llm";
import { buildSendHour } from "./timing";

export async function generateNotification(
  twin: Twin, strategy: Strategy, provider: LlmProvider,
): Promise<Notification> {
  const draft = await provider.draftNotification({ twin, strategy });
  const body =
    draft.body.length > strategy.maxLength
      ? draft.body.slice(0, strategy.maxLength).trimEnd() + "…"
      : draft.body;
  return {
    twinId: twin.id,
    strategyId: strategy.id,
    title: draft.title,
    body,
    rationale: draft.rationale,
    sendHourLocal: buildSendHour(strategy, twin),
  };
}
