import { NextResponse } from "next/server";
import { z } from "zod";
import { getCohort, setCohort } from "@/lib/store";
import { generateCohort } from "@/lib/generator";

export const dynamic = "force-dynamic";

export async function GET() {
  const twins = getCohort();
  return NextResponse.json({ count: twins.length, twins });
}

const Body = z.object({
  size: z.number().int().min(50).max(5000).default(1000),
  seed: z.string().min(1).default("demo"),
});

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  const { size, seed } = parsed.data;
  const twins = generateCohort(size, seed);
  setCohort(twins);
  return NextResponse.json({ count: twins.length, seed, size });
}
