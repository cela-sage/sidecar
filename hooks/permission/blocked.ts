import { atom, read, update } from "claude-code";

import type { EngineInterface } from "claude-code";

import { BlockedWords } from "../../shared/utils/permission";
import { tell } from "../tell";

export interface Ran {
  api: string;
  tool: string;
  input: unknown;
  error?: string;
}

const DENIED = "Permission for this action was denied";

const retrying = atom({ plugin: "sidecar", key: "retrying" }, false);
const approved = atom({ plugin: "sidecar", key: "approved" }, []);
// The validator reads an atom only in the file that declares it, so this repeats the one the review hooks write.
const runningTurn = atom({ plugin: "sidecar", key: "running" }, {});

/** A command that failed still ran, and only a refusal leaves its row standing. A grant queued for it dies with the run. */
export async function tellRan($: EngineInterface, { api, tool, input, error }: Ran): Promise<void> {
  if (error?.includes(DENIED)) return;
  const command = BlockedWords.callOf(tool, input);
  await update($, approved, (held) => held.filter((words) => BlockedWords.commandOf(words) !== command));
  await tell($, { api, path: "blocked/ran", body: { command } });
}

async function startRetry($: EngineInterface, { api, words }: { api: string; words: string }): Promise<void> {
  await update($, retrying, () => true);
  await tell($, { api, path: "blocked/state", body: { words, state: "retrying" } });
  void $.prompt.submit({ text: words, asUser: true });
}

// Any local process can send this control and its words land as the user's, so it retries only what this conversation was refused.
async function sawDenied($: EngineInterface, command: string): Promise<boolean> {
  return (await $.session.messages()).some(({ toolUses }) =>
    toolUses.some(
      (use) => !!use.isError && !!use.text?.startsWith(DENIED) && BlockedWords.callOf(use.tool, use.input) === command,
    ),
  );
}

export async function retryBlocked($: EngineInterface, { api, words }: { api: string; words: string }): Promise<void> {
  const command = BlockedWords.commandOf(words);
  if (!command || !(await sawDenied($, command))) return;
  if (!(await read($, runningTurn)).turnId) return startRetry($, { api, words });
  await update($, approved, (held) => (held.includes(words) ? held : [...held, words]));
  await tell($, { api, path: "blocked/state", body: { words, state: "approved" } });
  if (!(await read($, runningTurn)).turnId) await settleBlocked($, api);
}

export async function settleBlocked($: EngineInterface, api: string): Promise<void> {
  if (await read($, retrying)) {
    await update($, retrying, () => false);
    await tell($, { api, path: "blocked/settled", body: {} });
  }
  const [next] = await read($, approved);
  if (!next) return;
  await update($, approved, (held) => held.slice(1));
  await startRetry($, { api, words: next });
}
