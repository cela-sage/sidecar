import type { EngineInterface } from "claude-code";

import { type SeatTexts, seatTextsOf } from "./seat-texts";
import { ask, tell } from "./tell";

const WAIT_MS = 3000;

async function noteOf($: EngineInterface, { api, cwd }: { api: string; cwd: string }): Promise<SeatTexts | undefined> {
  const said = await ask($, { api, path: "seat-file", body: { cwd }, timeoutMs: WAIT_MS });
  return seatTextsOf(JSON.parse(said ?? "null"));
}

/** Hands a turn the rules that changed since this conversation read them, and the ones it started without while Sidecar was down. */
export async function tellRules($: EngineInterface, { api, cwd }: { api: string; cwd: string }): Promise<void> {
  const note = await noteOf($, { api, cwd });
  if (!note?.texts.length) return;
  for (const text of note.texts)
    await $.session.append({ message: { type: "user", content: [{ type: "text", text }] } });
  await tell($, { api, path: "seat-file", body: { seen: note.seen } });
}
