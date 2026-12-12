import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { modSnapshot, type ModSnapshot } from "../shared/band.ts";

function configDir(): string {
  return process.env.CLAUDE_CONFIG_DIR ?? join(homedir(), ".claude");
}

// Missing, half written (the mod's write is not one step) or another shape: no mod figures.
export async function readModSnapshot(sessionId: string): Promise<ModSnapshot | null> {
  if (!/^[A-Za-z0-9-]+$/.test(sessionId)) return null;
  try {
    const text = await readFile(join(configDir(), "hs-dev", "paseo-band", `${sessionId}.json`), "utf8");
    const parsed = modSnapshot.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
