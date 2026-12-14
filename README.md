# hs-dev band (Paseo plugin)

A pill above an agent's composer in [Paseo](https://paseo.sh): account, prompt cache countdown, last turn's cache hit, context fill, auto-compact headroom and session cost.

```
FA · 🧊 60m · hit 91% · ctx 81K (8%) · cpt 92% · $0.78
```

- **ctx** comes from Paseo itself (`lastUsage`), so it shows for any agent, Claude or not. **hit** (last turn's cache hit) and **cost** (the session's total) are Paseo's own `sessionMetrics` rows, shown when the provider reports them; so far only Claude does.
- **Account, cache and compact** come from the hs-dev Claude Code mod (0.6.0 or newer), which writes `<CLAUDE_CONFIG_DIR or ~/.claude>/hs-dev/paseo-band/<session id>.json`. Without the mod, the pill shows Paseo's items alone.
- The cache item turns yellow under 20% of its TTL left and drops out of the pill once expired.
- **mod stale**: the user wrote after the mod's last write and the turn is over, so the mod stopped publishing. Its items turn grey.
- **Tap the pill** for details: cache TTL, last request and expiry time, every Paseo metric, and the snapshot's age.
- **Sidebar badge**: each workspace row shows the soonest live cache among its Claude agents (🧊 `12m`), yellow under 20% left. Toggle it in the sidebar's Show menu.
- **Expiry alert**: when an idle Claude agent's 1h cache reaches the mod's warn point (10 minutes left), a Paseo notification opens that agent. 5m caches don't notify; they would after nearly every turn. Timers live in memory, so after a plugin or daemon restart an agent is watched again from its next turn.
- **Router line per turn**: under each Claude turn's reply, one line with what the hs-router Claude Code mod decided for that prompt (`router · deep · high · inline · /deck-maker · 1 sub`): the tier, the effort the turn ran at (`high→medium` when the router changed it), whether a dispatch directive was sent (`→ subagent`), the skill it suggested (hs-router 0.8.0 or newer), the skills that ran that turn (`ran /deck-maker`, whether the model called the Skill tool or you typed `/name`; read from Claude's transcript at `~/.claude/projects/<cwd>/<session id>.jsonl`, built-in commands like `/clear` left out) and how many sub-agents it routed. Tap it to unfold confidences, risky, the main-loop reason, the skill's reason, each sub-agent's model and Jev's latency. The plugin reads `~/.claude/delegation-router/decisions/*_<session id>.jsonl` (written whatever hs-router's **Log decisions** setting, which only gates its on-screen log) when the turn ends and appends the line to the agent's timeline. A session with no file at all gets no lines (hs-router not installed, off, keyless or excluded the whole time, or a non-Claude agent); in a session that has one, a turn without rows says **did not run this turn**. Start times live in memory: a turn already running when the plugin (re)loads gets no line.

## Install

Needs Paseo 0.21.0 or newer.

```bash
git clone https://github.com/hsleedevelop/paseo-plugin-hs-dev-mods
cd paseo-plugin-hs-dev-mods && npm install
paseo plugin install "$PWD"
```

## Develop

```bash
npm run typecheck
npm test
paseo plugin reload hs-dev-band
```
