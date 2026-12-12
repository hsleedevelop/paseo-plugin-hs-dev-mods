import type { PluginClientContext } from "@getpaseo/plugin/client";
import { CacheBadge } from "./client/badge";
import { Band } from "./client/band";
import { RouterTurnRow } from "./client/router";
import { ROUTER_TURN_KIND, routerTurn } from "./shared/router.ts";

export default function contribute(client: PluginClientContext) {
  const offs = [
    client.addComposerPillItem({ id: "band", title: "hs-dev band", Component: Band }),
    client.addWorkspaceRowBadgeItem({ id: "cache", title: "hs-dev prompt cache", icon: "Snowflake", Component: CacheBadge }),
    client.addTimelineRenderer({ kind: ROUTER_TURN_KIND, version: 1, schema: routerTurn, Component: RouterTurnRow }),
  ];
  return () => {
    for (const off of offs) off();
  };
}
