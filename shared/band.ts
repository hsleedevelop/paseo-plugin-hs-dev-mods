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

export const bandState = z.object({
  isClaude: z.boolean(),
  ctx: z.object({ used: z.number(), max: z.number() }).nullable(),
  mod: modSnapshot.nullable(),
});
export type BandState = z.infer<typeof bandState>;

export const readBandRpc = defineRpc({
  name: "band.read",
  input: z.object({ agentId: z.string().min(1) }),
  output: bandState,
});

export type Tone = "default" | "accent" | "warning" | "danger";
export type BandPart = { text: string; tone: Tone; bold?: boolean };

// The same items, wording and thresholds as the mod's terminal band.
export function bandParts(state: BandState, now: number): BandPart[] {
  const parts: BandPart[] = [];
  const { mod, ctx } = state;
  if (mod?.account) parts.push({ text: mod.account, tone: "default", bold: true });
  if (mod?.cache) {
    const left = mod.cache.anchorAt + mod.cache.ttlMs - now;
    if (left <= 0) parts.push({ text: "🧊 cache expired", tone: "danger" });
    else
      parts.push({
        text: `🧊 cache ${Math.ceil(left / 60_000)}m left`,
        tone: left < mod.cache.ttlMs * 0.2 ? "warning" : "accent",
      });
  }
  if (ctx && ctx.max > 0) {
    parts.push({ text: `ctx ${short(ctx.used)} (${Math.round((ctx.used / ctx.max) * 100)}%)`, tone: "default" });
  }
  if (mod?.compact) {
    const tone = mod.compact.color === "red" ? "danger" : mod.compact.color === "yellow" ? "warning" : "default";
    parts.push({ text: mod.compact.text, tone });
  }
  return parts;
}

export function short(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  return `${Math.round(n / 1_000)}K`;
}
