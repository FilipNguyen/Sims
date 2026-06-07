import { NextResponse } from "next/server";
import { llmAvailable, llmModel } from "@/lib/llm";

export const dynamic = "force-dynamic";

/** Powers the "live AI" pill so the user knows whether copy is Claude-written or templated. */
export function GET() {
  return NextResponse.json({ llm: llmAvailable(), model: llmModel() });
}
