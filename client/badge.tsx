import { type PluginWorkspaceRowBadgeItemProps, useAgents, useRpc } from "@getpaseo/plugin/client";
import { WorkspaceRowBadge } from "@getpaseo/plugin/client/ui";
import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import { readBandRpc, workspaceCacheBadge } from "../shared/band.ts";
import { bandQuery, useNow } from "./band.tsx";

// No icon: the app ships only some Lucide icons and not "snowflake", so the emoji goes in the label.
// The soonest live prompt cache among the workspace's Claude agents, on its sidebar row. The
// queries share the composer pill's cache key, so an open agent is not read twice.
export function CacheBadge({ workspaceId, host }: PluginWorkspaceRowBadgeItemProps) {
  const query = useMemo(
    () => ({
      hosts: [host.id],
      where: (a: { workspaceId: string; provider: string; background: boolean; status: string }) =>
        a.workspaceId === workspaceId && a.provider === "claude" && !a.background && a.status !== "closed",
    }),
    [host.id, workspaceId],
  );
  const agents = useAgents(query);
  const read = useRpc(readBandRpc);
  const results = useQueries({ queries: agents.map((agent) => bandQuery(read, agent.id)) });
  const now = useNow();

  const badge = workspaceCacheBadge(
    results.map((r) => r.data),
    now,
  );
  if (!badge) return null;
  return (
    <WorkspaceRowBadge
      label={`🧊 ${badge.label}`}
      tone={badge.tone}
      accessibilityLabel={`Prompt cache, ${badge.label} left`}
    />
  );
}
