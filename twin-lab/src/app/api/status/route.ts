import { NextResponse } from "next/server";
import { llmAvailable, llmModel } from "@/lib/llm";
import { memoryAvailable } from "@/lib/memory";

export const dynamic = "force-dynamic";

/** Powers the status pills: whether copy is Claude-written, and whether Mubit memory is on. */
export function GET() {
  return NextResponse.json({ llm: llmAvailable(), model: llmModel(), memory: memoryAvailable() });
}
