import assert from "node:assert/strict";
import { test } from "node:test";
import { effortName, ranOn, turnParts, turnRows } from "./router.ts";

const decision = { tier: "fast", confidence: 0.28, effort: 0.5, effortConfidence: 0.48, risky: 0.39, dispatch: "inline", dispatchConfidence: 0.95 };
const at = (s: number) => new Date(Date.UTC(2026, 11, 12, 5, 0, s)).toISOString();
const main = (s: number, extra: object = {}) =>
  JSON.stringify({ ts: at(s), kind: "main", turnId: "t", model: "claude-opus-5-5", effort: "high", decision, directed: null, predecided: null, changed: null, reason: "kept", jev: { outcome: "ok", ms: 177 }, ...extra });
const spawn = (s: number) =>
  JSON.stringify({ ts: at(s), kind: "spawn", turnId: "t", agentType: "Explore", model: "opus", named: null, decision, changed: "haiku", reason: "fast" });
const skill = (s: number, name: string | null) =>
  JSON.stringify({ ts: at(s), kind: "skill", turnId: "t", backend: "builtin", skill: name, reason: "ranked first", candidates: 12, ms: 90 });

test("only the rows since the turn began; a cut-off last line is skipped", () => {
  const text = [main(0), skill(1, "old"), skill(30, "deck-maker"), main(31), spawn(40), '{"ts":"2026'].join("\n");
  const turn = turnRows([text], Date.parse(at(29)));
  assert.equal(turn.main?.ts, at(31));
  assert.equal(turn.skill?.skill, "deck-maker");
  assert.equal(turn.spawns.length, 1);
});

test("a turn split across the session's two newest files is read whole", () => {
  const turn = turnRows([spawn(40), [skill(30, null), main(31)].join("\n")], Date.parse(at(29)));
  assert.ok(turn.main && turn.skill && turn.spawns.length === 1);
});

test("the line: tier, effort change, directive, skill, sub-agents", () => {
  const plain = turnRows([main(0)], 0);
  assert.deepEqual(turnParts(plain).map((p) => p.text), ["router", "fast", "high", "inline"]);
  const routed = turnRows([[main(0, { changed: { effort: "medium" }, directed: "subagent" }), skill(0, "deck-maker"), spawn(1)].join("\n")], 0);
  assert.deepEqual(turnParts(routed).map((p) => p.text), ["router", "fast", "high→medium", "→ subagent", "/deck-maker", "1 sub"]);
});

test("a turn with no rows says the router did not run", () => {
  const none = turnRows([main(0)], Date.parse(at(10)));
  assert.equal(ranOn(none), false);
  assert.deepEqual(turnParts(none).map((p) => p.text), ["router", "did not run this turn"]);
});

test("a decision with no confidences still parses", () => {
  const nulls = { tier: "deep", confidence: null, effort: null, effortConfidence: null, risky: null };
  assert.equal(turnRows([main(0, { decision: nulls })], 0).main?.decision?.tier, "deep");
});

test("effort score matches hs-router's rounding", () => {
  assert.deepEqual([0.01, 0.5, 1.73, 2.6, 4].map(effortName), ["low", "medium", "high", "xhigh", "xhigh"]);
});
