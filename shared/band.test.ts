import assert from "node:assert/strict";
import { test } from "node:test";
import { alertAt, bandParts, type BandState, staleSnapshot, workspaceCacheBadge } from "./band.ts";

const mod = (anchorAt: number) => ({
  v: 1 as const,
  writtenAt: 0,
  account: "FA",
  cache: { anchorAt, ttl: "1h" as const, ttlMs: 3_600_000, warnMs: 600_000 },
  compact: { text: "compact 83% left" },
});
const state = (anchorAt: number, extra: Partial<BandState> = {}): BandState => ({
  isClaude: true,
  ctx: { used: 162_000, max: 1_000_000 },
  mod: mod(anchorAt),
  stale: false,
  metrics: [],
  ...extra,
});

test("the mod's items, shortened for the pill", () => {
  assert.deepEqual(
    bandParts(state(0), 60_000).map((p) => p.text),
    ["FA", "🧊 59m left", "ctx 162K (16%)", "cpt 83% left"],
  );
});

test("cache tone: accent, warning under 20% left, danger once expired", () => {
  const cache = (now: number) => bandParts(state(0), now)[1];
  assert.equal(cache(60_000).tone, "accent");
  assert.equal(cache(50 * 60_000).tone, "warning");
  assert.deepEqual(cache(3_600_000), { text: "🧊 expired", tone: "danger" });
});

test("without the mod only ctx shows", () => {
  assert.deepEqual(
    bandParts(state(0, { mod: null }), 0).map((p) => p.text),
    ["ctx 162K (16%)"],
  );
});

test("hit sits right after the cache item, cost last", () => {
  const metrics = [{ label: "Cache (last turn)", value: "98%" }, { label: "Cost", value: "$4.23" }];
  assert.deepEqual(
    bandParts(state(0, { metrics }), 60_000).map((p) => p.text),
    ["FA", "🧊 59m left", "hit 98%", "ctx 162K (16%)", "cpt 83% left", "$4.23"],
  );
});

test("Paseo's cache hit and cost show for any provider", () => {
  const metrics = [
    { label: "Tokens", value: "41.7K ↑" },
    { label: "Cache (last turn)", value: "42%", tone: "warning" as const },
    { label: "Cost", value: "$0.78" },
  ];
  assert.deepEqual(bandParts(state(0, { isClaude: false, mod: null, metrics }), 0), [
    { text: "hit 42%", tone: "warning" },
    { text: "ctx 162K (16%)", tone: "default" },
    { text: "$0.78", tone: "default" },
  ]);
});

test("a stale snapshot dims the mod's items and says so", () => {
  const parts = bandParts(state(0, { stale: true }), 60_000);
  assert.deepEqual(parts.map((p) => p.tone), ["muted", "muted", "default", "muted", "warning"]);
  assert.equal(parts.at(-1)?.text, "mod stale");
});

test("stale only when the user wrote after the last write and the turn is over", () => {
  const snap = { ...mod(0), writtenAt: Date.parse("2026-12-12T03:00:00Z") };
  assert.equal(staleSnapshot(snap, false, "2026-12-12T03:01:00Z"), true);
  assert.equal(staleSnapshot(snap, true, "2026-12-12T03:01:00Z"), false);
  assert.equal(staleSnapshot(snap, false, "2026-12-12T02:59:00Z"), false);
  assert.equal(staleSnapshot(null, false, "2026-12-12T03:01:00Z"), false);
});

test("workspace badge: the soonest live cache, expired and stale ones left out", () => {
  const now = 50 * 60_000;
  assert.deepEqual(workspaceCacheBadge([state(0), state(30 * 60_000), undefined], now), { label: "10m", tone: "warning" });
  assert.deepEqual(workspaceCacheBadge([state(30 * 60_000)], now), { label: "40m", tone: "info" });
  assert.equal(workspaceCacheBadge([state(-60 * 60_000), state(30 * 60_000, { stale: true })], now), null);
});

test("expiry alert at the mod's warn point, 1h TTL only", () => {
  assert.equal(alertAt(mod(0).cache), 50 * 60_000);
  assert.equal(alertAt({ anchorAt: 0, ttl: "5m", ttlMs: 300_000, warnMs: 60_000 }), null);
});
