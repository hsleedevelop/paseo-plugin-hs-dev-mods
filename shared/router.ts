import { z } from "zod";
import type { BandPart } from "./band.ts";

// hs-router's decision log: one JSON line per decision, in
// <config>/delegation-router/decisions/<time of its first row>_<session id>.jsonl.
// Only the fields shown here are read; the rest of a row is ignored.
const decision = z.object({
  tier: z.string(),
  // Null when the backend reported none (policy.ts Decision).
  confidence: z.number().nullable(),
  effort: z.number().nullable(),
  effortConfidence: z.number().nullable(),
  risky: z.number().nullable(),
  dispatch: z.string().nullable().optional(),
  dispatchConfidence: z.number().nullable().optional(),
});
const jev = z.object({ outcome: z.string(), ms: z.number() });

export const mainRecord = z.object({
  ts: z.string(),
  kind: z.literal("main"),
  turnId: z.string().optional(),
  model: z.string().optional(),
  effort: z.string().nullable().optional(),
  decision: decision.nullable(),
  // The dispatch the model was told about; null when it carried the prompt out inline.
  directed: z.string().nullable().optional(),
  predecided: z.string().nullable().optional(),
  changed: z.object({ model: z.string().optional(), effort: z.string().optional() }).nullable().optional(),
  reason: z.string().optional(),
  jev: jev.optional(),
});
export type MainRecord = z.infer<typeof mainRecord>;

export const spawnRecord = z.object({
  ts: z.string(),
  kind: z.literal("spawn"),
  turnId: z.string().nullable().optional(),
  agentType: z.string(),
  model: z.string().nullable().optional(),
  named: z.string().nullable().optional(),
  decision: decision.nullable(),
  changed: z.string().nullable().optional(),
  reason: z.string().optional(),
  jev: jev.optional(),
});
export type SpawnRecord = z.infer<typeof spawnRecord>;

// hs-router 0.8.0 and newer: the skill suggestion's verdict for a prompt.
export const skillRecord = z.object({
  ts: z.string(),
  kind: z.literal("skill"),
  turnId: z.string().nullable().optional(),
  backend: z.string().optional(),
  skill: z.string().nullable(),
  reason: z.string().optional(),
  candidates: z.number().optional(),
  ms: z.number().optional(),
});
export type SkillRecord = z.infer<typeof skillRecord>;

// One Paseo turn's routing, appended to the agent's timeline when the turn ends.
export const ROUTER_TURN_KIND = "hs-router-turn";
export const routerTurn = z.object({
  main: mainRecord.nullable(),
  skill: skillRecord.nullable(),
  spawns: z.array(spawnRecord),
});
export type RouterTurn = z.infer<typeof routerTurn>;

// The rows written since `since` (ms). A row cut short by a write in progress fails to parse and
// is skipped. The last main and skill rows win: a turn has one of each, and a retry writes again.
export function turnRows(texts: readonly string[], since: number): RouterTurn {
  const turn: RouterTurn = { main: null, skill: null, spawns: [] };
  const rows: { at: number; row: unknown }[] = [];
  for (const text of texts) {
    for (const line of text.split("\n")) {
      try {
        const row = JSON.parse(line) as { ts?: unknown };
        const at = typeof row.ts === "string" ? Date.parse(row.ts) : NaN;
        if (at >= since) rows.push({ at, row });
      } catch {
        // cut short
      }
    }
  }
  rows.sort((a, b) => a.at - b.at);
  for (const { row } of rows) {
    const main = mainRecord.safeParse(row);
    if (main.success) turn.main = main.data;
    const skill = skillRecord.safeParse(row);
    if (skill.success) turn.skill = skill.data;
    const spawn = spawnRecord.safeParse(row);
    if (spawn.success) turn.spawns.push(spawn.data);
  }
  return turn;
}

export function ranOn(turn: RouterTurn): boolean {
  return !!(turn.main || turn.skill || turn.spawns.length > 0);
}

// Jev's effort score as hs-router reads it (policy.ts effortLevel): rounded, 0 low to 3 xhigh.
const EFFORTS = ["low", "medium", "high", "xhigh"] as const;
export function effortName(score: number): string {
  return EFFORTS[Math.min(EFFORTS.length - 1, Math.max(0, Math.round(score)))]!;
}

export function turnParts(turn: RouterTurn): BandPart[] {
  const parts: BandPart[] = [{ text: "router", tone: "muted", bold: true }];
  if (!ranOn(turn)) return [...parts, { text: "did not run this turn", tone: "warning" }];
  const { main } = turn;
  const d = main?.decision;
  if (main && !d) parts.push({ text: `no answer (${main.jev?.outcome ?? "unknown"})`, tone: "warning" });
  if (main && d) {
    parts.push({ text: d.tier, tone: "default" });
    if (main.changed?.model) parts.push({ text: `→ ${main.changed.model}`, tone: "accent" });
    if (main.changed?.effort) parts.push({ text: `${main.effort ?? "?"}→${main.changed.effort}`, tone: "accent" });
    else if (main.effort) parts.push({ text: main.effort, tone: "default" });
    if (main.directed) parts.push({ text: `→ ${main.directed}`, tone: "accent" });
    else parts.push({ text: main.predecided ? "inline (preset)" : "inline", tone: "default" });
  }
  if (turn.skill) {
    parts.push(turn.skill.skill ? { text: `/${turn.skill.skill}`, tone: "accent" } : { text: "no skill", tone: "muted" });
  }
  if (turn.spawns.length > 0) parts.push({ text: `${turn.spawns.length} sub`, tone: "default" });
  return parts;
}
