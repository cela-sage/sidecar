import { atom, read, update } from "claude-code";

import type { EngineInterface } from "claude-code";

// Held by the host rather than the module, since a reload during the turn resets module variables.
const queued = atom({ plugin: "sidecar", key: "queued" }, []);
// The validator reads an atom only in the file that declares it, so this repeats the one the review hooks write.
const runningTurn = atom({ plugin: "sidecar", key: "running" }, {});

async function isTurnRunning($: EngineInterface): Promise<boolean> {
  return !!(await read($, runningTurn)).turnId;
}

async function submitted($: EngineInterface, text: string): Promise<boolean> {
  return !(await $.prompt.submit({ text, asUser: true })).drop;
}

// Auto mode trusts an asUser prompt only when it starts its own turn, and awaiting one mid-turn holds that turn.
export async function submitWords($: EngineInterface, text: string): Promise<boolean> {
  if (!(await isTurnRunning($))) return submitted($, text);
  await update($, queued, (list) => [...list, text]);
  if (!(await isTurnRunning($))) await settleWords($);
  return true;
}

export async function settleWords($: EngineInterface): Promise<void> {
  let taken: string[] = [];
  await update($, queued, (list) => {
    taken = list;
    return [];
  });
  for (const text of taken)
    if (!(await submitted($, text))) $.ui.toast(`Sidecar could not hand your words to this conversation: ${text}`);
}
