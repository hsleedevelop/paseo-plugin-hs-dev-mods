import type { PluginClientContext } from "@getpaseo/plugin/client";
import { CacheBadge } from "./client/badge";
import { Band } from "./client/band";

export default function contribute(client: PluginClientContext) {
  const offs = [
    client.addComposerPillItem({ id: "band", title: "hs-dev band", Component: Band }),
    client.addWorkspaceRowBadgeItem({ id: "cache", title: "hs-dev prompt cache", icon: "Snowflake", Component: CacheBadge }),
  ];
  return () => {
    for (const off of offs) off();
  };
}
