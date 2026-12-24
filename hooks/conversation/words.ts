import { atom, read, update } from "claude-code";

import type { EngineInterface, Register } from "claude-code";

import { ChannelNote } from "../../shared/utils/channel";

import { owe } from "./owed";

type On = Parameters<Register>[0];

// Held by the host rather than the module, since a reload during the turn resets module variables.
const queued = atom({ plugin: "sidecar", key: "queued" }, []);
// The user's channel notes on their way in, each spent by the row it shapes.
const notes = atom({ plugin: "sidecar", key: "notes" }, []);
// The validator reads an atom only in the file that declares it, so this repeats the one the review hooks write.
const runningTurn = atom({ plugin: "sidecar", key: "running" }, {});

export interface Words {
  text: string;
  isNote: boolean;
}

// Left behind, the entry would act on a stranger's same words later.
export const spent =
  (body: string) =>
  (list: string[]): string[] =>
    list.filter((one, at) => at !== list.indexOf(body));

async function isTurnRunning($: EngineInterface): Promise<boolean> {
  return !!(await read($, runningTurn)).turnId;
}

async function submitted($: EngineInterface, text: string): Promise<boolean> {
  const isIn = !(await $.prompt.submit({ text, asUser: true })).drop;
  if (!isIn) await update($, notes, spent(text));
  return isIn;
}

// Auto mode trusts an asUser prompt only when it starts its own turn, and awaiting one mid-turn holds that turn.
export async function submitWords($: EngineInterface, { text, isNote }: Words): Promise<boolean> {
  if (isNote) await update($, notes, (list) => [...list, text]);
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

// The chat tells a channel note the user wrote from words they typed by this shape, which only the mod gives a row.
export const registerWords = (on: On): void => {
  on(
    "session.append",
    { door: "prompt", origin: { kind: "plugin", name: "sidecar", asUser: true } },
    async ($, e, next) => {
      const [block, ...rest] = e.message.content;
      const said = block?.type === "text" && !rest.length ? block.text : undefined;
      const text = typeof said === "string" ? said : undefined;
      const blocks = text && (await read($, notes)).includes(text) ? ChannelNote.blocksOf(text) : undefined;
      await owe($, blocks && text).catch(() => undefined);
      if (!text || !blocks) return next(e);
      await update($, notes, spent(text));
      const content = blocks.map((one) => ({ type: "text" as const, text: one }));
      return next({ ...e, message: { ...e.message, content } });
    },
  );
};
