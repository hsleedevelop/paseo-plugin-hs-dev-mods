# hs-dev band (Paseo plugin)

A pill above a Claude agent's composer in [Paseo](https://paseo.sh): account, prompt cache countdown, context fill and auto-compact headroom.

```
FA · 🧊 cache 60m left · ctx 81K (8%) · compact 92% left
```

- **ctx** comes from Paseo itself (`lastUsage`), so it shows for any Claude agent.
- **Account, cache and compact** come from the hs-dev Claude Code mod (0.6.0 or newer), which writes `<CLAUDE_CONFIG_DIR or ~/.claude>/hs-dev/paseo-band/<session id>.json`. Without the mod, the pill shows ctx alone.
- The cache item turns yellow under 20% of its TTL left and red once expired. Hidden for non-Claude agents.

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
