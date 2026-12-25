import type { EngineInterface, On } from "claude-code";

import { tellBroken } from "./broken";
import { type SeatTexts, seatTextsOf } from "./seat-texts";
import { owedRules } from "./start";
import { ask } from "./tell";

const WAIT_MS = 3000;

async function noteOf(
  $: EngineInterface,
  { api, body }: { api: string; body: object },
): Promise<SeatTexts | undefined> {
  const said = await ask($, { api, path: "seat-file", body, timeoutMs: WAIT_MS });
  return seatTextsOf(JSON.parse(said ?? "null"));
}

// A prompt never waits on Sidecar, so a note that fails is dropped here and asked for again on the next prompt.
export const registerCopyNote = (on: On, api: string): void => {
  on("classic.UserPromptSubmit", async ($, e, next) => {
    const answer = await next(e);
    if (answer.block) return answer;
    const rules = await owedRules($, api).catch(() => []);
    const note = await noteOf($, { api, body: {} }).catch(() => undefined);
    if (note) void noteOf($, { api, body: { seen: note.seen } }).catch(() => undefined);
    const told = [...rules, ...(note?.texts ?? [])];
    return told.length ? { ...answer, additionalContext: [...(answer.additionalContext ?? []), ...told] } : answer;
  }).catch(($, _e, next) => tellBroken($, { api, hook: "classic.UserPromptSubmit", next }));
};
