import { atom, read, update } from "claude-code";

import type { EngineInterface } from "claude-code";

import { BlockedWords } from "../../shared/utils/permission";
import { tell } from "../tell";

export type BlockedNews =
  | { kind: "denied"; tool: string; input: unknown; reason: string }
  | { kind: "ran"; tool: string; input: unknown; error?: string };

const DENIED = "Permission for this action was denied";

const retrying = atom({ plugin: "sidecar", key: "retrying" }, false);
const approved = atom({ plugin: "sidecar", key: "approved" }, []);
// The validator reads an atom only in the file that declares it, so this repeats the one the review hooks write.
const runningTurn = atom({ plugin: "sidecar", key: "running" }, {});
const blocks = atom({ plugin: "sidecar", key: "blocks" }, { inRow: 0, total: 0 });
const IN_A_ROW = 3;
const IN_ALL = 20;
const FALLS_BACK = "so now it asks you. Allow once runs this with no classifier.";

const fieldOf = (input: unknown, name: string): string | undefined => {
  if (!input || typeof input !== "object" || !(name in input)) return undefined;
  const value: unknown = Reflect.get(input, name);
  return typeof value === "string" ? value : undefined;
};

const commandOf = (tool: string, input: unknown): string =>
  (tool === "Bash" ? fieldOf(input, "command") : undefined) ?? `${tool} ${JSON.stringify(input)}`;

// A command that failed still ran, and only a refusal leaves its row standing. A grant queued for it dies with the run.
export async function tellBlocked(
  $: EngineInterface,
  { api, news }: { api: string; news: BlockedNews },
): Promise<void> {
  const command = commandOf(news.tool, news.input);
  if (news.kind === "denied") {
    const what = fieldOf(news.input, "description") ?? command;
    await update($, blocks, ({ inRow, total }) => ({ inRow: inRow + 1, total: total + 1 }));
    return tell($, { api, path: "blocked", body: { tool: news.tool, what, command, reason: news.reason } });
  }
  if (news.error?.includes(DENIED)) return;
  await update($, blocks, ({ total }) => ({ inRow: 0, total }));
  await update($, approved, (held) => held.filter((words) => BlockedWords.commandOf(words) !== command));
  await tell($, { api, path: "blocked/ran", body: { command } });
}

// The block that trips the fallback fires no PermissionDenied of its own, and the prompt carries no count.
export async function fallbackLine($: EngineInterface): Promise<string | undefined> {
  const { inRow, total } = await read($, blocks);
  if (inRow + 1 >= IN_A_ROW) return `Auto mode blocked ${inRow + 1} in a row, ${FALLS_BACK}`;
  return total + 1 >= IN_ALL ? `Auto mode blocked ${total + 1} in this session, ${FALLS_BACK}` : undefined;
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
      (use) => !!use.isError && !!use.text?.startsWith(DENIED) && commandOf(use.tool, use.input) === command,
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
