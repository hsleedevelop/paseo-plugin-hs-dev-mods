import type { PluginServerContext } from "@getpaseo/plugin/server";
import { watchCacheExpiry } from "./server/alerts.ts";
import { readBand } from "./server/band.ts";
import { watchRouterTurns } from "./server/router.ts";
import { readBandRpc } from "./shared/band.ts";

export default function contribute(server: PluginServerContext) {
  server.handle(readBandRpc, async ({ agentId }, { paseo }) => (await readBand(paseo, agentId)).state);
  const offs = [watchCacheExpiry(server), watchRouterTurns(server)];
  return () => {
    for (const off of offs) off();
  };
}
