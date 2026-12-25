import { atom, read, update } from "claude-code";

import type { EngineInterface } from "claude-code";

import type { OwedAnswer, OwedWords } from "../../shared/types/conversation/sent";

// Held by the host rather than the module, since a reload during the turn resets module variables.
const owed = atom({ plugin: "sidecar", key: "owed" }, { words: [], asks: 0 });

const WAIT_MS = 5000;
// An agent that still says nothing after this many asks is stuck, and its last words stand as the answer.
const ASKS_MAX = 3;

const isAnswer = (value: unknown): value is OwedAnswer =>
  !!value && typeof value === "object" && (!("ask" in value) || typeof value.ask === "string");

/** Something the user wrote reached this turn, and Sidecar says as it ends whether they still wait to hear back. */
export async function owe($: EngineInterface, said: Omit<OwedWords, "at">): Promise<void> {
  const at = await $.clock.now();
  await update($, owed, ({ words }) => ({ words: [...words, { at, ...said }], asks: 0 }));
}

/** A message in this chat, wherever they wrote. */
export async function settleOwed($: EngineInterface): Promise<void> {
  await update($, owed, () => ({ words: [], asks: 0 }));
}

/** What to ask before the turn may end, or nothing once they have heard back or Sidecar can't tell. */
export async function askOwed($: EngineInterface, api: string): Promise<string | undefined> {
  const { words, asks } = await read($, owed);
  if (!words.length || asks >= ASKS_MAX) return undefined;
  const id = await $.session.id();
  const reply = await $.http.fetch(`${api}/api/sessions/${id.slice(0, 8)}/owed`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ words }),
    timeoutMs: WAIT_MS,
  });
  const said: unknown = reply.ok ? JSON.parse(reply.text) : undefined;
  if (!isAnswer(said) || !said.ask) return undefined;
  await update($, owed, (now) => ({ ...now, asks: now.asks + 1 }));
  return said.ask;
}
