import type { Activity } from "./types";
import { hashSeed } from "./rng";

// Code-defined pixel-art sprites (no binary assets). ASCII rows + a palette per glyph,
// rendered as merged SVG <rect> runs (see pixel-room.tsx). Palettes are DawnBringer-32.

export interface Rect { x: number; y: number; w: number; h: number; fill: string }

/** Merge horizontal runs of the same glyph into single rects (≈70% fewer nodes). */
export function spriteToRects(rows: string[], palette: Record<string, string>): Rect[] {
  const out: Rect[] = [];
  for (let y = 0; y < rows.length; y++) {
    const row = rows[y];
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      if (ch === "." || !palette[ch]) { x++; continue; }
      let run = 1;
      while (x + run < row.length && row[x + run] === ch) run++;
      out.push({ x, y, w: run, h: 1, fill: palette[ch] });
      x += run;
    }
  }
  return out;
}

// ---- character (12×16) -----------------------------------------------------
export const CHAR_IDLE = [
  "....HHHH....", "...HHHHHH...", "..HHHHHHHH..", "..HSSSSSSH..",
  "..HSSSSSSH..", "..SSeSSeSS..", "..SSSSSSSS..", "..SSSmmSSS..",
  "...SSSSSS...", "...CCCCCC...", "..CCCCCCCC..", "..SCCCCCCS..",
  "..SCPPPPCS..", "...PPPPPP...", "...PP..PP...", "...oo..oo...",
];
export const CHAR_PHONE = [
  "....HHHH....", "...HHHHHH...", "..HHHHHHHH..", "..HSSSSSSH..",
  "..HSSSSSSH..", "..SSeSSeSS..", "..SSSSSSSS..", "..SSSmmSSS..",
  "...SSSSSS...", "...CCCCCC...", ".bgCCCCCCC..", ".bgSCCCCCS..",
  "..SCPPPPCS..", "...PPPPPP...", "...PP..PP...", "...oo..oo...",
];
export const CHAR_SLEEP = [
  "................", "..........Z.....", ".........Z......", "...HHHHSSSS.....",
  "..HHHHHSeSS.....", "..HHHHHSSSS.....", "..CCCCCCCCSS....", "..CCCCCCCCSS....",
  "..CPPPPPPPP.....", "...PPPPPPoo.....", "................", "................",
];

// ---- furniture -------------------------------------------------------------
const BED = [
  "................", ".kkkkkkkkkkkkkk.", ".kWWWWWWWWWWWWk.", ".kWwwwwwwwwwwWk.",
  ".kWPPPPPPPPPPWk.", ".kWPpPPPPPPpPWk.", ".kWPPPPPPPPPPWk.", ".kWFFFFFFFFFFWk.",
  ".kWffffffffffWk.", ".kWFFFFFFFFFFWk.", ".kkkkkkkkkkkkkk.", "................",
];
const DESK = [
  "................", ".....kkkkkk.....", ".....kSSSSk.....", ".....kSssSk.....",
  ".....LkkkkL.....", "...kkkkkkkkkk...", "...kWwwwwwwWk...", "...kWDDDDDDWk...",
  "...kW......Wk...", "...kW......Wk...", "...kk......kk...", "................",
];
const COUCH = [
  "................", "................", ".kk........kk...", ".kCk......kCk...",
  ".kCkkkkkkkkCk...", ".kCCCCCCCCCCk...", ".kCccccccccCk...", ".kCDDDDDDDDCk...",
  ".kCDdDdDdDdCk...", ".kkDDDDDDDDkk...", "..k........k....", "................",
];
const STOVE = [
  "..............", "....FyyF......", ".....yy.......", "....SSSS......",
  "...SWWWWS.....", "...SWyyWS.....", "..kkkkkkkk....", "..kGgggggk....",
  "..kGRRRRGk....", "..kGgggggk....", "..kGOOOOGk....", "..kGgggggk....",
  "..kkkkkkkk....", "..............",
];
const SHOWER = [
  "..............", "...kSSSSSk....", "...kSk........", "...kSk........",
  "..ddddd.......", "...d.d.d......", "..d.d.d.......", "...d.d.d......",
  ".kkkkkkkkkk...", ".kBbbbbbbBk...", ".kBwwwwwwBk...", ".kBbbbbbbBk...",
  ".kBwwwwwwBk...", ".kBbbbbbbBk...", ".kkkkkkkkkk...", "..............",
];
const DUMBBELL = [
  "................", ".kk........kk...", ".kMk......kMk...", ".kMkkkkkkkkMk...",
  ".kMMSSSSSSMMk...", ".kMMSSSSSSMMk...", ".kMkkkkkkkkMk...", ".kMk......kMk...",
  ".kk........kk...", "................",
];

const FUR_PAL: Record<string, Record<string, string>> = {
  bed: { k: "#45283c", W: "#cbdbfc", w: "#9badb7", P: "#5b6ee1", p: "#306082", F: "#d9a066", f: "#8f563b" },
  desk: { k: "#45283c", S: "#5fcde4", s: "#306082", L: "#847e87", W: "#8a6f30", w: "#663931", D: "#45283c" },
  couch: { k: "#45283c", C: "#37946e", c: "#4b692f", D: "#323c39", d: "#696a6a" },
  stove: { k: "#45283c", G: "#847e87", g: "#696a6a", R: "#df7126", S: "#9badb7", W: "#cbdbfc", y: "#cbdbfc", F: "#fbf236", O: "#222034" },
  shower: { k: "#45283c", S: "#847e87", d: "#5fcde4", B: "#306082", b: "#222034", W: "#5fcde4", w: "#cbdbfc" },
  dumbbell: { k: "#45283c", M: "#595652", S: "#9badb7" },
};
const FUR_ROWS: Record<string, string[]> = { bed: BED, desk: DESK, couch: COUCH, stove: STOVE, shower: SHOWER, dumbbell: DUMBBELL };

const ACTIVITY_FUR: Record<Activity, string | null> = {
  sleep: "bed", shower: "shower", breakfast: "stove", lunch: "stove", cooking: "stove",
  work: "desk", gym: "dumbbell", leisure: "couch", winddown: "couch", social: "couch",
  commute: null, errand: null,
};

export interface FurnitureSprite { rows: string[]; palette: Record<string, string>; w: number; h: number }
export function furnitureFor(activity: Activity): FurnitureSprite | null {
  const key = ACTIVITY_FUR[activity];
  if (!key) return null;
  const rows = FUR_ROWS[key];
  return { rows, palette: FUR_PAL[key], w: rows[0].length, h: rows.length };
}

// ---- recolorable character palette -----------------------------------------
const SKIN = ["#eec39a", "#d9a066", "#c08552", "#8f563b", "#663931"];
const HAIR = ["#663931", "#222034", "#d9a066", "#df7126", "#847e87", "#d77bba"];
const SHIRT = ["#ac3232", "#5b6ee1", "#6abe30", "#5fcde4", "#76428a", "#9badb7"];
const PANTS = ["#306082", "#323c39", "#8a6f30", "#45283c"];

export function paletteFor(id: string): Record<string, string> {
  const h = hashSeed(id);
  return {
    S: SKIN[h % SKIN.length], H: HAIR[(h >> 3) % HAIR.length],
    C: SHIRT[(h >> 6) % SHIRT.length], P: PANTS[(h >> 9) % PANTS.length],
    o: "#222034", e: "#222034", m: "#8f563b", b: "#222034", g: "#5fcde4", Z: "#cbdbfc",
  };
}

export const FLOOR_COLOR = "#8a6f30";
export const FLOOR_SEAM = "#6f5826";
export const WALL_COLOR = "#9badb7";
export const WALL_STRIPE = "#aebccb";
export const WALL_BASE = "#7a7d86";
