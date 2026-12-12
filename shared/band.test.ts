import assert from "node:assert/strict";
import { test } from "node:test";
import { bandParts, type BandState } from "./band.ts";

const mod = (anchorAt: number) => ({
  v: 1 as const,
  writtenAt: 0,
  account: "FA",
  cache: { anchorAt, ttl: "1h" as const, ttlMs: 3_600_000, warnMs: 600_000 },
  compact: { text: "compact 83% left" },
});
const state = (anchorAt: number): BandState => ({ isClaude: true, ctx: { used: 162_000, max: 1_000_000 }, mod: mod(anchorAt) });

test("the four items in the mod's order and wording", () => {
  assert.deepEqual(
    bandParts(state(0), 60_000).map((p) => p.text),
    ["FA", "🧊 cache 59m left", "ctx 162K (16%)", "compact 83% left"],
  );
});

test("cache tone: accent, warning under 20% left, danger once expired", () => {
  const cache = (now: number) => bandParts(state(0), now)[1];
  assert.equal(cache(60_000).tone, "accent");
  assert.equal(cache(50 * 60_000).tone, "warning");
  assert.deepEqual(cache(3_600_000), { text: "🧊 cache expired", tone: "danger" });
});

test("without the mod only ctx shows", () => {
  assert.deepEqual(
    bandParts({ isClaude: true, ctx: { used: 162_000, max: 1_000_000 }, mod: null }, 0).map((p) => p.text),
    ["ctx 162K (16%)"],
  );
});
