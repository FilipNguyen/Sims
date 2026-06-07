import { describe, it, expect, beforeEach } from "vitest";
import { MockProvider, getProvider } from "./llm";
import { generateNotification } from "./notification";
import { makeStrategy } from "./strategies";
import { generateTwin } from "./generator";

const twin = generateTwin("llm", 0);

describe("MockProvider", () => {
  const p = new MockProvider();
  it("is offline and deterministic", async () => {
    const s = makeStrategy({ tone: "warm", timingPolicy: "predicted_peak", cadenceDays: 2, personalizationDepth: 2 });
    expect(p.mode).toBe("offline");
    expect(await p.draftNotification({ twin, strategy: s })).toEqual(await p.draftNotification({ twin, strategy: s }));
  });
  it("varies copy by personalization depth", async () => {
    const deep = await p.draftNotification({ twin, strategy: makeStrategy({ tone: "warm", timingPolicy: "predicted_peak", cadenceDays: 2, personalizationDepth: 2 }) });
    const generic = await p.draftNotification({ twin, strategy: makeStrategy({ tone: "warm", timingPolicy: "predicted_peak", cadenceDays: 2, personalizationDepth: 0 }) });
    expect(deep.body).not.toBe(generic.body);
  });
  it("reacts in character with a valid sentiment", async () => {
    const r = await p.reactInCharacter({ twin, title: "hi", body: "x" });
    expect(typeof r.opened).toBe("boolean");
    expect(r.sentiment).toBeGreaterThanOrEqual(-1);
    expect(r.sentiment).toBeLessThanOrEqual(1);
  });
});

describe("generateNotification", () => {
  it("clamps the body to maxLength and sets the send hour", async () => {
    const s = makeStrategy({ tone: "coach", timingPolicy: "fixed_evening", cadenceDays: 1, personalizationDepth: 2, maxLength: 40 });
    const n = await generateNotification(twin, s, new MockProvider());
    expect(n.body.length).toBeLessThanOrEqual(41);
    expect(n.sendHourLocal).toBe(20);
  });
});

describe("getProvider", () => {
  beforeEach(() => { delete process.env.LLM_API_KEY; });
  it("falls back to offline with no key", () => {
    expect(getProvider().mode).toBe("offline");
  });
});
