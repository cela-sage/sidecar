import { atom, read, update } from "claude-code";

import type { EngineInterface, ToolCallResult } from "claude-code";

import { BlockedWords } from "../../shared/utils/permission";
import { tell } from "../tell";

export interface Ran {
  api: string;
  tool: string;
  input: unknown;
}

interface Ended {
  id: string;
  error?: string;
}

const DENIED = "Permission for this action was denied";
const ASKED = `Sidecar has told the user about this call, and they review it soon. Their yes or no comes back to you by itself, so nobody asks for it: not you, in a message or a channel, and no lead of yours. Go on with what does not need it, or end your turn and wait. Once you no longer need it, take it back with \`sidecar blocked drop\`, which clears their notification. Where they wait for you in this chat, say in one line where you are, with no question.`;

const retrying = atom({ plugin: "sidecar", key: "retrying" }, false);
const approved = atom({ plugin: "sidecar", key: "approved" }, []);
// The validator reads an atom only in the file that declares it, so this repeats the one the review hooks write.
const runningTurn = atom({ plugin: "sidecar", key: "running" }, {});

const started = new Set<string>();

/** Claude Code fires `tool.run` for an allowed call alone, so one heard here was not stopped, whatever its output says. */
export const startRun = (id: string): void => void started.add(id);

/** Whether auto mode stopped the call that just ended. It forgets the call's start, so it answers once. */
export const endedStopped = ({ id, error }: Ended): boolean => !started.delete(id) && !!error?.startsWith(DENIED);

export async function tellRan($: EngineInterface, { api, tool, input }: Ran): Promise<void> {
  const command = BlockedWords.callOf(tool, input);
  await update($, approved, (held) => held.filter((words) => BlockedWords.commandOf(words) !== command));
  await tell($, { api, path: "blocked/ran", body: { command } });
}

/** Claude Code tells a stopped agent to ask the user, who already has the call in front of them, so this says who asks. */
export const withAsked = (done: ToolCallResult): ToolCallResult => {
  if (done.isError) return { ...done, context: [...(done.context ?? []), ASKED] };
  return done.deny ? { deny: `${done.deny}\n\n${ASKED}` } : done;
};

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
