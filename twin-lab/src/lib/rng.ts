export type RNG = () => number;

/** Mulberry32 PRNG: fast, tiny, deterministic. Returns a fn yielding [0,1). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a hash of joined parts → 32-bit uint seed. Stable across runs/processes. */
export function hashSeed(...parts: Array<string | number>): number {
  let h = 2166136261 >>> 0;
  const s = parts.join("|");
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** A seeded generator from string/number keys. */
export function seededRng(...parts: Array<string | number>): () => number {
  return mulberry32(hashSeed(...parts));
}

/** Triangular noise in [-scale, scale]. */
export function noise(rng: () => number, scale: number): number {
  return (rng() + rng() - 1) * scale;
}

/** Pick an element deterministically. */
export function pick<T>(rng: () => number, arr: readonly T[]): T {
  return arr[Math.floor(rng() * arr.length)];
}

/** Weighted pick: weights need not be normalized. */
export function weightedPick<T>(rng: () => number, items: readonly T[], weights: readonly number[]): T {
  const total = weights.reduce((s, w) => s + w, 0);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= weights[i];
    if (r <= 0) return items[i];
  }
  return items[items.length - 1];
}

export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const clamp = (lo: number, hi: number, x: number) => Math.max(lo, Math.min(hi, x));
