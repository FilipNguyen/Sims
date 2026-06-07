import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Minimal file-backed store: just the last run, so the Agents tab can read it.
const DIR = process.env.DATA_DIR ?? "data";
const FILE = join(DIR, "last-run.json");

export function saveRun<T>(run: T): void {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(FILE, JSON.stringify(run));
}

export function loadRun<T>(): T | null {
  try {
    return JSON.parse(readFileSync(FILE, "utf8")) as T;
  } catch {
    return null;
  }
}
