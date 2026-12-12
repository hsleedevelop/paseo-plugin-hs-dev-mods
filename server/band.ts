import type { PluginHandlerContext } from "@getpaseo/plugin/server";
import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { modSnapshot, staleSnapshot, type BandState, type ModSnapshot } from "../shared/band.ts";

type Paseo = PluginHandlerContext["paseo"];

function configDir(): string {
  return process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude");
}

// Missing, half written (the mod's write is not one step) or another shape: no mod figures.
export async function readModSnapshot(sessionId: string): Promise<ModSnapshot | null> {
  if (!/^[A-Za-z0-9-]+$/.test(sessionId)) return null;
  try {
    const text = await readFile(join(configDir(), "hs-dev", "paseo-band", `${sessionId}.json`), "utf8");
    const parsed = modSnapshot.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

const NONE: BandState = { isClaude: false, ctx: null, mod: null, stale: false, metrics: [] };

// ctx and Paseo's metrics for any provider; the mod's figures for Claude only.
export async function readBand(paseo: Paseo, agentId: string): Promise<{ state: BandState; running: boolean }> {
  const agent = (await paseo.agents.ref(agentId).refresh())?.agent;
  if (!agent) return { state: NONE, running: false };
  const running = agent.status === "running";
  const usage = agent.lastUsage;
  const ctx =
    usage?.contextWindowUsedTokens != null && usage.contextWindowMaxTokens
      ? { used: usage.contextWindowUsedTokens, max: usage.contextWindowMaxTokens }
      : null;
  const metrics = agent.sessionMetrics ?? [];
  const isClaude = agent.provider === "claude";
  const sessionId = isClaude ? agent.persistence?.sessionId : undefined;
  const mod = sessionId ? await readModSnapshot(sessionId) : null;
  const stale = staleSnapshot(mod, running, agent.lastUserMessageAt ?? null);
  return { state: { isClaude, ctx, mod, stale, metrics }, running };
}
