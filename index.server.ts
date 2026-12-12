import type { PluginServerContext } from "@getpaseo/plugin/server";
import { readModSnapshot } from "./server/band";
import { readBandRpc } from "./shared/band.ts";

export default function contribute(server: PluginServerContext) {
  server.handle(readBandRpc, async ({ agentId }, { paseo }) => {
    const agent = (await paseo.agents.ref(agentId).refresh())?.agent;
    if (!agent || agent.provider !== "claude") return { isClaude: false, ctx: null, mod: null };
    const usage = agent.lastUsage;
    const ctx =
      usage?.contextWindowUsedTokens != null && usage.contextWindowMaxTokens
        ? { used: usage.contextWindowUsedTokens, max: usage.contextWindowMaxTokens }
        : null;
    const sessionId = agent.persistence?.sessionId;
    return { isClaude: true, ctx, mod: sessionId ? await readModSnapshot(sessionId) : null };
  });
  return () => {};
}
