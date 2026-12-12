import {
  type PluginComposerPillItemProps,
  type PluginComposerPillPopoverProps,
  useRpc,
} from "@getpaseo/plugin/client";
import { useQuery } from "@tanstack/react-query";
import { Fragment, useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { type BandState, bandParts, cacheLeft, metricTone, readBandRpc, short, type Tone } from "../shared/band.ts";

// The mod's terminal band redraws every 15 s too; the countdown is in minutes.
export const TICK_MS = 15_000;

export function bandQuery(read: (input: { agentId: string }) => Promise<BandState>, agentId: string) {
  return {
    queryKey: ["hs-dev-band", agentId],
    queryFn: () => read({ agentId }),
    refetchInterval: TICK_MS,
    retry: false,
  };
}

export function useNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), TICK_MS);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function toneColors({ colors }: PluginComposerPillItemProps["theme"]): Record<Tone, string> {
  return {
    default: colors.foreground,
    muted: colors.foregroundMuted,
    accent: colors.accent,
    warning: colors.statusWarning,
    danger: colors.statusDanger,
  };
}

// A pill above the composer, in the row with the other plugins' pills. Not
// ComposerPill: it takes one label in one color, and the cache item's color
// is the expiry warning. Tapping it opens the details.
export function Band({ agentId, theme, openPopover }: PluginComposerPillItemProps) {
  const { colors } = theme;
  const query = useQuery(bandQuery(useRpc(readBandRpc), agentId));
  const now = useNow();

  if (!query.data) return null;
  const parts = bandParts(query.data, now);
  if (parts.length === 0) return null;
  const toneColor = toneColors(theme);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="hs-dev band details"
      onPress={() => openPopover(BandDetail)}
      style={[styles.band, { backgroundColor: colors.surface0, borderColor: colors.border }]}
    >
      <Text numberOfLines={1} style={styles.line}>
        {parts.map((part, i) => (
          <Fragment key={i}>
            {i > 0 ? <Text style={{ color: colors.foregroundMuted }}> · </Text> : null}
            <Text style={{ color: toneColor[part.tone], fontWeight: part.bold ? "700" : "400" }}>{part.text}</Text>
          </Fragment>
        ))}
      </Text>
    </Pressable>
  );
}

type Row = { label: string; value: string; tone?: Tone };

const clock = (ms: number) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
const ago = (ms: number) => (ms < 60_000 ? "just now" : `${Math.floor(ms / 60_000)}m ago`);

function detailRows(state: BandState, now: number): Row[] {
  const rows: Row[] = [];
  const { mod, ctx } = state;
  if (mod?.account) rows.push({ label: "Account", value: mod.account });
  if (mod?.cache) {
    const left = cacheLeft(mod.cache, now);
    rows.push({ label: "Cache TTL", value: mod.cache.ttl });
    rows.push({ label: "Last request", value: clock(mod.cache.anchorAt) });
    rows.push({
      label: "Expires",
      value: left > 0 ? `${clock(mod.cache.anchorAt + mod.cache.ttlMs)} (${Math.ceil(left / 60_000)}m left)` : "expired",
      tone: left <= 0 ? "danger" : left < mod.cache.ttlMs * 0.2 ? "warning" : "default",
    });
  }
  if (ctx && ctx.max > 0) {
    rows.push({ label: "Context", value: `${short(ctx.used)} / ${short(ctx.max)} (${Math.round((ctx.used / ctx.max) * 100)}%)` });
  }
  if (mod?.compact) rows.push({ label: "Auto-compact", value: mod.compact.text });
  for (const m of state.metrics) rows.push({ label: m.label, value: m.value, tone: metricTone(m.tone) });
  if (mod) {
    rows.push({
      label: "Mod snapshot",
      value: state.stale ? `stale, written ${ago(now - mod.writtenAt)}` : `written ${ago(now - mod.writtenAt)}`,
      tone: state.stale ? "warning" : "muted",
    });
  } else if (state.isClaude) {
    rows.push({ label: "Mod snapshot", value: "none (needs hs-dev 0.6.0+)", tone: "muted" });
  }
  return rows;
}

function BandDetail({ agentId, theme }: PluginComposerPillPopoverProps) {
  const query = useQuery(bandQuery(useRpc(readBandRpc), agentId));
  const now = useNow();
  if (!query.data) return null;
  const toneColor = toneColors(theme);
  return (
    <View style={styles.detail}>
      {detailRows(query.data, now).map((row) => (
        <View key={row.label} style={styles.row}>
          <Text style={[styles.label, { color: theme.colors.foregroundMuted }]}>{row.label}</Text>
          <Text style={[styles.value, { color: toneColor[row.tone ?? "default"] }]}>{row.value}</Text>
        </View>
      ))}
    </View>
  );
}

export const styles = StyleSheet.create({
  band: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 14, height: 36, justifyContent: "center" },
  line: { fontSize: 13 },
  detail: { padding: 12, gap: 6, minWidth: 260 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 16 },
  label: { fontSize: 13 },
  value: { fontSize: 13, fontWeight: "500" },
});
