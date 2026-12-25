import type { EngineInterface, On } from "claude-code";

import { tellBroken } from "./broken";
import { isText, owedRules } from "./start";

interface CopyNote {
  texts: string[];
  seen: unknown;
}

const WAIT_MS = 3000;

const noteOf = (value: unknown): CopyNote | undefined =>
  !!value && typeof value === "object" && "texts" in value && Array.isArray(value.texts) && "seen" in value
    ? { texts: value.texts.filter(isText), seen: value.seen }
    : undefined;

async function ask($: EngineInterface, { api, body }: { api: string; body: object }): Promise<CopyNote | undefined> {
  const id = await $.session.id();
  const reply = await $.http.fetch(`${api}/api/sessions/${id.slice(0, 8)}/seat-file`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    timeoutMs: WAIT_MS,
  });
  return reply.ok ? noteOf(JSON.parse(reply.text)) : undefined;
}

// A prompt never waits on Sidecar, so a note that fails is dropped here and asked for again on the next prompt.
export const registerCopyNote = (on: On, api: string): void => {
  on("classic.UserPromptSubmit", async ($, e, next) => {
    const answer = await next(e);
    if (answer.block) return answer;
    const rules = await owedRules($, api).catch(() => []);
    const note = await ask($, { api, body: {} }).catch(() => undefined);
    if (note) void ask($, { api, body: { seen: note.seen } }).catch(() => undefined);
    const told = [...rules, ...(note?.texts ?? [])];
    return told.length ? { ...answer, additionalContext: [...(answer.additionalContext ?? []), ...told] } : answer;
  }).catch(($, _e, next) => tellBroken($, { api, hook: "classic.UserPromptSubmit", next }));
};
