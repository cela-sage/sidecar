import type { EngineInterface } from "claude-code";

import { type SeatTexts, seatTextsOf } from "./seat-texts";
import { ask, tell } from "./tell";
import { offerTools } from "./tool";

const WAIT_MS = 3000;

async function noteOf($: EngineInterface, api: string): Promise<SeatTexts | undefined> {
  const said = await ask($, { api, path: "seat-file", body: {}, timeoutMs: WAIT_MS });
  return seatTextsOf(JSON.parse(said ?? "null"));
}

/** A row added later misses the first request, so the rules go in before the turn begins. */
export async function tellRules($: EngineInterface, api: string): Promise<void> {
  const note = await noteOf($, api);
  if (!note?.texts.length) return;
  for (const text of note.texts)
    await $.session.append({ message: { type: "user", content: [{ type: "text", text }] } });
  await tell($, { api, path: "seat-file", body: { seen: note.seen } });
  if (note.hasTools) await offerTools($, api);
}
