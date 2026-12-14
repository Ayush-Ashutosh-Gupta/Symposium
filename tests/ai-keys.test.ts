import { describe, expect, it } from "vitest";
import {
  coolDown,
  parseKeys,
  pickKey,
  retryAfterMs,
  type KeyPoolState,
} from "@/lib/ai/keys";

function pool(n: number): KeyPoolState {
  return { cursor: 0, lastUsed: -1, cooldownUntil: Array(n).fill(0) };
}

describe("key rotation (ADR 0011)", () => {
  it("walks the keys in order and never repeats the same key twice in a row", () => {
    const s = pool(3);
    const picks = [0, 0, 0, 0].map(() => pickKey(s, 3, 1000));
    expect(picks).toEqual([0, 1, 2, 0]);
  });

  it("skips a cooling key and uses it again after the cooldown ends", () => {
    const s = pool(2);
    coolDown(s, 0, 60_000, 1000);
    expect(pickKey(s, 2, 2000)).toBe(1);
    expect(pickKey(s, 2, 2000)).toBe(-1);
    expect(pickKey(s, 2, 62_000)).toBe(0);
  });

  it("reads Retry-After seconds, else falls back to 60 seconds", () => {
    expect(retryAfterMs("30", 1000)).toBe(30_000);
    expect(retryAfterMs(null, 1000)).toBe(60_000);
    expect(retryAfterMs("0", 1000)).toBe(60_000);
    expect(retryAfterMs("junk", 1000)).toBe(60_000);
  });

  it("parses the env var: trims, drops empties and dupes, caps at 5", () => {
    expect(parseKeys(" a , b,,a, c ,d,e,f ")).toEqual([
      "a",
      "b",
      "c",
      "d",
      "e",
    ]);
    expect(parseKeys(undefined)).toEqual([]);
    expect(parseKeys("")).toEqual([]);
    expect(parseKeys("one")).toEqual(["one"]);
  });
});
