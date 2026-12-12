import { type PluginComposerPillItemProps, useRpc } from "@getpaseo/plugin/client";
import { useQuery } from "@tanstack/react-query";
import { Fragment, useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { bandParts, readBandRpc, type Tone } from "../shared/band.ts";

// The mod's terminal band redraws every 15 s too; the countdown is in minutes.
const TICK_MS = 15_000;

// A pill above the composer, in the row with the other plugins' pills. Not
// ComposerPill: it takes one label in one color, and the cache item's color
// is the expiry warning.
export function Band({ agentId, theme }: PluginComposerPillItemProps) {
  const { colors } = theme;
  const read = useRpc(readBandRpc);
  const query = useQuery({
    queryKey: ["hs-dev-band", agentId],
    queryFn: () => read({ agentId }),
    refetchInterval: TICK_MS,
    retry: false,
  });
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, []);

  if (!query.data?.isClaude) return null;
  const parts = bandParts(query.data, now);
  if (parts.length === 0) return null;
  const toneColor: Record<Tone, string> = {
    default: colors.foreground,
    accent: colors.accent,
    warning: colors.statusWarning,
    danger: colors.statusDanger,
  };

  return (
    <View style={[styles.band, { backgroundColor: colors.surface0, borderColor: colors.border }]}>
      <Text numberOfLines={1} style={styles.line}>
        {parts.map((part, i) => (
          <Fragment key={i}>
            {i > 0 ? <Text style={{ color: colors.foregroundMuted }}> · </Text> : null}
            <Text style={{ color: toneColor[part.tone], fontWeight: part.bold ? "700" : "400" }}>{part.text}</Text>
          </Fragment>
        ))}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  band: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, height: 36, justifyContent: "center" },
  line: { fontSize: 13 },
});
