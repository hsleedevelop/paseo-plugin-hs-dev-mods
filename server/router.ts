import type { PluginHandlerContext, PluginServerContext } from "@getpaseo/plugin/server";
import { readdir, readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { invokedSkills, ROUTER_TURN_KIND, turnRows } from "../shared/router.ts";

type Paseo = PluginHandlerContext["paseo"];

// hs-router writes under $HOME/.claude whatever CLAUDE_CONFIG_DIR says.
const DIR = join(homedir(), ".claude", "delegation-router", "decisions");

// hs-router's writes are not awaited by its hooks; give the last one a moment past turn.after.
const SETTLE_MS = 1_500;
// Paseo's turn.before and hs-router's prompt.submit are separate clocks on one machine; a row a
// little before the turn started still belongs to it.
const LEAD_MS = 2_000;

// The session's files, newest two: a session writes a new one after a resume, a reload or about
// 90 rows, and one turn can straddle two.
async function sessionFiles(sessionId: string): Promise<string[]> {
  if (!/^[A-Za-z0-9-]+$/.test(sessionId)) return [];
  try {
    const names = (await readdir(DIR)).filter((n) => n.endsWith(`_${sessionId}.jsonl`)).sort().reverse();
    return await Promise.all(names.slice(0, 2).map((n) => readFile(join(DIR, n), "utf8").catch(() => "")));
  } catch {
    return [];
  }
}

// Claude's transcript for the session: <config>/projects/<cwd, every non-alphanumeric as ->/<id>.jsonl.
async function transcript(cwd: string, sessionId: string): Promise<string> {
  const config = process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude");
  const slug = cwd.replace(/[^A-Za-z0-9]/g, "-");
  return readFile(join(config, "projects", slug, `${sessionId}.jsonl`), "utf8").catch(() => "");
}

async function appendTurn(paseo: Paseo, agentId: string, startedAt: number): Promise<void> {
  const agent = (await paseo.agents.ref(agentId).refresh())?.agent;
  const sessionId = agent?.persistence?.sessionId;
  if (!sessionId) return;
  const files = await sessionFiles(sessionId);
  // No file at all: hs-router never ran in this session (not installed, off, keyless, excluded).
  // Say nothing rather than mark every turn of a session it was never meant for.
  if (files.length === 0) return;
  const turn = turnRows(files, startedAt - LEAD_MS);
  // The transcript is written by the same process as the turn, so no lead is needed.
  turn.invoked = invokedSkills(await transcript(agent.cwd, sessionId), startedAt);
  await paseo.agents.ref(agentId).timeline.append({
    type: "plugin",
    id: `${ROUTER_TURN_KIND}:${agentId}:${startedAt}`,
    kind: ROUTER_TURN_KIND,
    version: 1,
    data: turn,
  });
}

// One row per Claude turn, after its reply: what hs-router decided for that prompt. Start times
// live in memory, so a turn already running when the plugin (re)loads gets no row.
export function watchRouterTurns(server: PluginServerContext): () => void {
  const started = new Map<string, number>();
  const offs = [
    server.addHook("agent.turn.before", async ({ agent }) => {
      if (agent.provider === "claude" && !agent.background) started.set(agent.id, Date.now());
    }),
    server.addHook("agent.turn.after", async ({ agent }, { paseo }) => {
      const startedAt = started.get(agent.id);
      started.delete(agent.id);
      if (startedAt === undefined) return;
      setTimeout(() => void appendTurn(paseo, agent.id, startedAt).catch(() => {}), SETTLE_MS);
    }),
    server.addHook("agent.archive.after", async ({ agent }) => void started.delete(agent.id)),
    server.addHook("agent.close.after", async ({ agent }) => void started.delete(agent.id)),
  ];
  return () => {
    for (const off of offs) off();
    started.clear();
  };
}
