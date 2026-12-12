# hs-dev band (Paseo plugin)

A pill above an agent's composer in [Paseo](https://paseo.sh): account, prompt cache countdown, context fill, auto-compact headroom, last turn's cache hit and session cost.

```
FA · 🧊 cache 60m left · ctx 81K (8%) · compact 92% left · hit 91% · $0.78
```

- **ctx** comes from Paseo itself (`lastUsage`), so it shows for any agent, Claude or not. **hit** (last turn's cache hit) and **cost** (the session's total) are Paseo's own `sessionMetrics` rows, shown when the provider reports them; so far only Claude does.
- **Account, cache and compact** come from the hs-dev Claude Code mod (0.6.0 or newer), which writes `<CLAUDE_CONFIG_DIR or ~/.claude>/hs-dev/paseo-band/<session id>.json`. Without the mod, the pill shows Paseo's items alone.
- The cache item turns yellow under 20% of its TTL left and red once expired.
- **mod stale**: the user wrote after the mod's last write and the turn is over, so the mod stopped publishing. Its items turn grey.
- **Tap the pill** for details: cache TTL, last request and expiry time, every Paseo metric, and the snapshot's age.
- **Sidebar badge**: each workspace row shows the soonest live cache among its Claude agents (🧊 `12m`), yellow under 20% left. Toggle it in the sidebar's Show menu.
- **Expiry alert**: when an idle Claude agent's 1h cache reaches the mod's warn point (10 minutes left), a Paseo notification opens that agent. 5m caches don't notify; they would after nearly every turn. Timers live in memory, so after a plugin or daemon restart an agent is watched again from its next turn.

## Install

Needs Paseo 0.21.1 or newer.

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
