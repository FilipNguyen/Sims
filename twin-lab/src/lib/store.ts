import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Twin, CampaignState } from "./types";

// Simple file-backed JSON store — no native deps, durable across restarts.
const DIR = process.env.DATA_DIR ?? "data";
const p = (f: string) => join(DIR, f);

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(p(file), "utf8")) as T;
  } catch {
    return fallback;
  }
}

function writeJson(file: string, value: unknown): void {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(p(file), JSON.stringify(value));
}

export const getCohort = (): Twin[] => readJson<Twin[]>("cohort.json", []);
export const setCohort = (twins: Twin[]): void => writeJson("cohort.json", twins);

export const getCampaign = (): CampaignState | null => readJson<CampaignState | null>("campaign.json", null);
export const setCampaign = (c: CampaignState): void => writeJson("campaign.json", c);

export const getReals = (): number[] => readJson<number[]>("calibration.json", []);
export const setReals = (r: number[]): void => writeJson("calibration.json", r);
