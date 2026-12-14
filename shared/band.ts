import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

// What hs-dev's cache-watch writes to <config>/hs-dev/paseo-band/<session id>.json.
export const modSnapshot = z.object({
  v: z.literal(1),
  writtenAt: z.number(),
  account: z.string().nullable(),
  cache: z
    .object({ anchorAt: z.number(), ttl: z.enum(["5m", "1h"]), ttlMs: z.number(), warnMs: z.number() })
    .nullable(),
  compact: z.object({ text: z.string(), color: z.enum(["red", "yellow"]).optional() }).nullable(),
});
export type ModSnapshot = z.infer<typeof modSnapshot>;
export type ModCache = NonNullable<ModSnapshot["cache"]>;

// Paseo's own provider-formatted rows, such as "Cache (last turn)" and "Cost".
export const metric = z.object({
  label: z.string(),
  value: z.string(),
  tone: z.enum(["default", "ok", "warning", "danger"]).optional(),
});
export type Metric = z.infer<typeof metric>;

export const bandState = z.object({
  isClaude: z.boolean(),
  ctx: z.object({ used: z.number(), max: z.number() }).nullable(),
  mod: modSnapshot.nullable(),
  // The user wrote after the mod's last write and the turn is over: the mod stopped publishing.
  stale: z.boolean(),
  metrics: z.array(metric),
});
export type BandState = z.infer<typeof bandState>;

export const readBandRpc = defineRpc({
  name: "band.read",
  input: z.object({ agentId: z.string().min(1) }),
  output: bandState,
});

export type Tone = "default" | "muted" | "accent" | "warning" | "danger";
export type BandPart = { text: string; tone: Tone; bold?: boolean };

export function cacheLeft(cache: ModCache, now: number): number {
  return cache.anchorAt + cache.ttlMs - now;
}

// The mod's terminal band turns yellow under 20% of the TTL.
function cacheTone(cache: ModCache, left: number): Tone {
  return left < cache.ttlMs * 0.2 ? "warning" : "accent";
}

export function staleSnapshot(mod: ModSnapshot | null, running: boolean, lastUserMessageAt: string | null): boolean {
  if (!mod || running || !lastUserMessageAt) return false;
  return Date.parse(lastUserMessageAt) > mod.writtenAt;
}

// The mod's items in its order, shortened for the pill, with Paseo's cache hit beside the cache and
// its cost last.
export function bandParts(state: BandState, now: number): BandPart[] {
  const parts: BandPart[] = [];
  const { mod, ctx, stale } = state;
  const dim = (tone: Tone): Tone => (stale ? "muted" : tone);
  if (mod?.account) parts.push({ text: mod.account, tone: dim("default"), bold: true });
  // An expired cache drops out of the pill; the detail sheet still says so.
  const left = mod?.cache ? cacheLeft(mod.cache, now) : 0;
  if (mod?.cache && left > 0) {
    parts.push({ text: `🧊 ${Math.ceil(left / 60_000)}m`, tone: dim(cacheTone(mod.cache, left)) });
  }
  const hit = state.metrics.find((m) => m.label.startsWith("Cache"));
  if (hit) parts.push({ text: `hit ${hit.value}`, tone: metricTone(hit.tone) });
  if (ctx && ctx.max > 0) {
    parts.push({ text: `ctx ${short(ctx.used)} (${Math.round((ctx.used / ctx.max) * 100)}%)`, tone: "default" });
  }
  if (mod?.compact) {
    const tone = mod.compact.color === "red" ? "danger" : mod.compact.color === "yellow" ? "warning" : "default";
    parts.push({ text: mod.compact.text.replace(/^compact\b/, "cpt").replace(/ left$/, ""), tone: dim(tone) });
  }
  const cost = state.metrics.find((m) => m.label === "Cost");
  if (cost) parts.push({ text: cost.value, tone: "default" });
  if (stale) parts.push({ text: "mod stale", tone: "warning" });
  return parts;
}

export function metricTone(tone: Metric["tone"]): Tone {
  return tone === "warning" ? "warning" : tone === "danger" ? "danger" : "default";
}

// A workspace's sidebar badge: the soonest live cache among its Claude agents. Expired ones are
// left out, or every old workspace would stay red.
export function workspaceCacheBadge(
  states: readonly (BandState | undefined)[],
  now: number,
): { label: string; tone: "info" | "warning" } | null {
  let soonest: { cache: ModCache; left: number } | null = null;
  for (const state of states) {
    const cache = state?.mod?.cache;
    if (!cache || state.stale) continue;
    const left = cacheLeft(cache, now);
    if (left > 0 && (!soonest || left < soonest.left)) soonest = { cache, left };
  }
  if (!soonest) return null;
  return {
    label: `${Math.ceil(soonest.left / 60_000)}m`,
    tone: soonest.left < soonest.cache.ttlMs * 0.2 ? "warning" : "info",
  };
}

// When to notify that an idle agent's cache is about to expire: the mod's own warn point. Only the
// 1h TTL: a 5m cache would notify after nearly every turn left unanswered for 4 minutes.
export function alertAt(cache: ModCache): number | null {
  return cache.ttl === "1h" ? cache.anchorAt + cache.ttlMs - cache.warnMs : null;
}

export function short(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  return `${Math.round(n / 1_000)}K`;
}
