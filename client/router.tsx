import type { PluginTimelineItemProps } from "@getpaseo/plugin/client";
import { Fragment, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Tone } from "../shared/band.ts";
import { effortName, ranOn, type RouterTurn, turnParts } from "../shared/router.ts";
import { styles as bandStyles, toneColors } from "./band";

type Row = { key: string; label: string; value: string; tone?: Tone };

const conf = (n: number | null | undefined) => (n == null ? "" : ` (${n.toFixed(2)})`);

function detailRows(turn: RouterTurn): Row[] {
  const rows: Row[] = [];
  const { main, skill } = turn;
  const d = main?.decision;
  if (d) {
    rows.push({ key: "tier", label: "Tier", value: `${d.tier}${conf(d.confidence)}` });
    if (d.effort != null) {
      rows.push({ key: "effort", label: "Effort asked", value: `${effortName(d.effort)} ${d.effort.toFixed(1)}${conf(d.effortConfidence)}` });
    }
    if (d.risky != null) {
      rows.push({ key: "risky", label: "Risky", value: d.risky.toFixed(2), tone: d.risky >= 0.5 ? "warning" : "default" });
    }
    rows.push({ key: "dispatch", label: "Dispatch", value: `${d.dispatch ?? "none"}${conf(d.dispatchConfidence)}` });
  }
  if (main) {
    rows.push({
      key: "directive",
      label: "Directive",
      value: main.directed
        ? `sent: ${main.directed}`
        : main.predecided
          ? `left out (${main.predecided})`
          : d?.dispatch && d.dispatch !== "inline"
            ? // hs-router drops a non-inline answer only under minDispatchConfidence; the plugin
              // can't read the setting, so it names the default.
              `none: ${d.dispatch}${conf(d.dispatchConfidence)} under the bar (0.6 by default)`
            : "none (inline)",
      tone: main.directed ? "accent" : "muted",
    });
    if (main.model) rows.push({ key: "ran", label: "Ran at", value: `${main.model} / ${main.effort ?? "default"}` });
    if (main.reason) rows.push({ key: "main", label: "Main loop", value: main.reason, tone: main.changed ? "accent" : "default" });
    if (main.jev) {
      rows.push({ key: "jev", label: "Jev", value: `${main.jev.outcome}, ${main.jev.ms}ms`, tone: main.jev.outcome === "ok" ? "muted" : "warning" });
    }
  }
  if (skill) {
    rows.push({ key: "skill", label: "Skill suggested", value: skill.skill ? `/${skill.skill}` : "none", tone: skill.skill ? "accent" : "muted" });
    if (skill.reason) rows.push({ key: "skillWhy", label: "Skill reason", value: skill.reason });
    const how = [skill.backend, skill.candidates != null ? `${skill.candidates} candidates` : null, skill.ms != null ? `${skill.ms}ms` : null];
    rows.push({ key: "skillHow", label: "Skill pick", value: how.filter(Boolean).join(", "), tone: "muted" });
  }
  const invoked = turn.invoked ?? [];
  if (invoked.length > 0) {
    rows.push({ key: "invoked", label: "Skills run", value: invoked.map((s) => `/${s}`).join(", "), tone: "accent" });
  }
  for (const [i, s] of turn.spawns.entries()) {
    const to = s.changed ?? s.named ?? s.model ?? "inherited";
    rows.push({ key: `spawn${i}`, label: s.agentType, value: s.reason ? `${to}: ${s.reason}` : to });
  }
  if (!ranOn(turn)) {
    rows.push({ key: "none", label: "Why", value: "no decision row this turn: toggled off, keyless, excluded, or a bare /command", tone: "muted" });
  }
  return rows;
}

// One line under each Claude turn: what hs-router decided for its prompt. Tap to unfold.
export function RouterTurnRow({ item, theme }: PluginTimelineItemProps<RouterTurn>) {
  const [open, setOpen] = useState(false);
  const turn = item.data;
  const toneColor = toneColors(theme);
  const { colors } = theme;
  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="hs-router decision for this turn"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((v) => !v)}
      >
        <Text numberOfLines={1} style={styles.line}>
          {turnParts(turn).map((part, i) => (
            <Fragment key={i}>
              {i > 0 ? <Text style={{ color: colors.foregroundMuted }}> · </Text> : null}
              <Text style={{ color: toneColor[part.tone], fontWeight: part.bold ? "700" : "400" }}>{part.text}</Text>
            </Fragment>
          ))}
          <Text style={{ color: colors.foregroundMuted }}>{open ? "  ▾" : "  ▸"}</Text>
        </Text>
      </Pressable>
      {open ? (
        <View style={[bandStyles.detail, styles.detail, { borderColor: colors.border }]}>
          {detailRows(turn).map((row) => (
            <View key={row.key} style={bandStyles.row}>
              <Text style={[bandStyles.label, { color: colors.foregroundMuted }]}>{row.label}</Text>
              <Text style={[bandStyles.value, styles.value, { color: toneColor[row.tone ?? "default"] }]}>{row.value}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingVertical: 4 },
  line: { fontSize: 12 },
  detail: { borderWidth: 1, borderRadius: 8, marginTop: 6, alignSelf: "flex-start", maxWidth: 560 },
  value: { flexShrink: 1, textAlign: "right" },
});
