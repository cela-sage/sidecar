import type { EngineInterface, On } from "claude-code";

import { owedRules } from "./start";

interface CopyNote {
  text: string;
  seen: unknown;
}

const WAIT_MS = 3000;

const noteOf = (value: unknown): CopyNote | undefined =>
  !!value && typeof value === "object" && "text" in value && typeof value.text === "string" && "seen" in value
    ? { text: value.text, seen: value.seen }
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
    const told = [...rules, ...(note ? [note.text] : [])];
    return told.length ? { ...answer, additionalContext: [...(answer.additionalContext ?? []), ...told] } : answer;
  });
};
