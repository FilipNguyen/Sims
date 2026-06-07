import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Minimal file-backed store: just the last run, so the Agents tab can read it.
// On serverless (Vercel) the project dir is read-only — use the writable, if
// ephemeral, /tmp there. The simulator reads the API response directly, so this
// store is best-effort: a failed write must never break a run.
const DIR = process.env.DATA_DIR ?? (process.env.VERCEL ? "/tmp/twin-lab" : "data");
const FILE = join(DIR, "last-run.json");

export function saveRun<T>(run: T): void {
  try {
    mkdirSync(DIR, { recursive: true });
    writeFileSync(FILE, JSON.stringify(run));
  } catch {
    // read-only / ephemeral filesystem — persistence is optional, swallow it.
  }
}

export function loadRun<T>(): T | null {
  try {
    return JSON.parse(readFileSync(FILE, "utf8")) as T;
  } catch {
    return null;
  }
}
