import type { PluginHandlerContext, PluginServerContext } from "@getpaseo/plugin/server";
import { alertAt, cacheLeft } from "../shared/band.ts";
import { readBand } from "./band.ts";

type Paseo = PluginHandlerContext["paseo"];
type Agent = { id: string; title: string | null };

// The mod publishes from its own turn-complete hook, a moment after Paseo's turn.after.
const SETTLE_MS = 5_000;

// One timer per idle Claude agent, armed after each turn and dropped when the next one starts.
// Timers live in memory: a plugin or daemon restart forgets them until the agent's next turn.
export function watchCacheExpiry(server: PluginServerContext): () => void {
  const timers = new Map<string, ReturnType<typeof setTimeout>>();
  const clear = (id: string) => {
    clearTimeout(timers.get(id));
    timers.delete(id);
  };
  const arm = (paseo: Paseo, agent: Agent, delay: number) => {
    clear(agent.id);
    timers.set(
      agent.id,
      setTimeout(() => void check(paseo, agent).catch(() => {}), Math.max(0, delay)),
    );
  };

  // Reads the snapshot again each time: a later request moves the anchor.
  async function check(paseo: Paseo, agent: Agent) {
    timers.delete(agent.id);
    const { state, running } = await readBand(paseo, agent.id);
    const cache = state.mod?.cache;
    if (running || state.stale || !cache) return;
    const at = alertAt(cache);
    const now = Date.now();
    const left = cacheLeft(cache, now);
    if (at === null || left <= 0) return;
    if (now < at) return arm(paseo, agent, at - now);
    await server.notifications.send({
      title: `🧊 Prompt cache expires in ${Math.ceil(left / 60_000)}m`,
      body: agent.title ?? "Claude agent",
      key: `cache-expiry:${cache.anchorAt}`,
      open: { type: "agent", agentId: agent.id },
    });
  }

  const offs = [
    server.addHook("agent.turn.after", async ({ agent }, { paseo }) => {
      if (agent.provider === "claude" && !agent.background) arm(paseo, agent, SETTLE_MS);
    }),
    server.addHook("agent.turn.before", async ({ agent }) => clear(agent.id)),
    server.addHook("agent.archive.after", async ({ agent }) => clear(agent.id)),
    server.addHook("agent.close.after", async ({ agent }) => clear(agent.id)),
  ];
  return () => {
    for (const off of offs) off();
    for (const timer of timers.values()) clearTimeout(timer);
    timers.clear();
  };
}
