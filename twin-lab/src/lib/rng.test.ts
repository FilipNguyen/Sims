import { describe, it, expect } from "vitest";
import { mulberry32, hashSeed, seededRng, weightedPick } from "./rng";

describe("rng", () => {
  it("hashSeed is deterministic and sensitive", () => {
    expect(hashSeed("a", 1)).toBe(hashSeed("a", 1));
    expect(hashSeed("a", 1)).not.toBe(hashSeed("a", 2));
  });
  it("mulberry32 yields [0,1) and is reproducible", () => {
    const a = mulberry32(42), b = mulberry32(42);
    for (let i = 0; i < 500; i++) {
      const v = a();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
    expect(mulberry32(7)()).toBe(mulberry32(7)());
    expect([b(), b()]).toEqual([mulberry32(42)(), (() => { const f = mulberry32(42); f(); return f(); })()]);
  });
  it("weightedPick respects heavy weights", () => {
    let hits = 0;
    for (let i = 0; i < 1000; i++) if (weightedPick(seededRng("w", i), ["a", "b"], [99, 1]) === "a") hits++;
    expect(hits).toBeGreaterThan(900);
  });
});
