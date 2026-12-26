import { atom, read, update } from "claude-code";

import type { EngineInterface, Register } from "claude-code";

import { tellBroken } from "../broken";
import { ChannelNote } from "../../shared/utils/channel/note";

import { owe } from "./owed";

type On = Parameters<Register>[0];

// Held by the host rather than the module, since a reload during the turn resets module variables.
const queued = atom({ plugin: "sidecar", key: "queued" }, []);
// The user's channel notes on their way in, each spent by the row it shapes.
const notes = atom({ plugin: "sidecar", key: "notes" }, []);
// The validator reads an atom only in the file that declares it, so this repeats the one the review hooks write.
const runningTurn = atom({ plugin: "sidecar", key: "running" }, {});

const underWay = new Set<string>();
const waiting: (() => void)[] = [];

export interface Words {
  api: string;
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

async function takeQueued($: EngineInterface): Promise<string[]> {
  let taken: string[] = [];
  await update($, queued, (list) => {
    taken = list;
    return [];
  });
  return taken;
}

const nextCall = (): Promise<void> =>
  underWay.size ? Promise.resolve() : new Promise((resolve) => void waiting.push(resolve));

/** A tool call of the main conversation begins, so the turn is sure of another step. */
export const beginCall = (id: string): void => {
  underWay.add(id);
  for (const go of waiting.splice(0)) go();
};

export const endCall = (id: string): void => void underWay.delete(id);

interface Entering {
  api: string;
  text: string;
}

async function keep($: EngineInterface, text: string): Promise<void> {
  await update($, queued, (list) => [...list, text]);
  if (!(await isTurnRunning($))) await settleWords($);
}

async function enter($: EngineInterface, { api, text }: Entering): Promise<void> {
  const sent = await $.prompt.submit({ text, asUser: true, wait: false }).catch(() => undefined);
  if (!sent || sent.drop) return keep($, text);
  const isNote = (await read($, notes)).includes(text);
  if (isNote) await update($, notes, spent(text));
  await owe($, { api, text, isNote });
}

// Claude Code lets words that enter a running turn approve nothing, so near its end they wait and start their own.
// It also takes none from a hook on the tool call itself, so the hook that received them waits for one.
async function joinWords($: EngineInterface, api: string): Promise<void> {
  await nextCall();
  await Promise.all((await takeQueued($)).map((text) => enter($, { api, text })));
}

/** The user's words start a turn, or wait for the running one to reach its next step. */
export async function submitWords($: EngineInterface, { api, text, isNote }: Words): Promise<boolean> {
  if (isNote) await update($, notes, (list) => [...list, text]);
  if (!(await isTurnRunning($))) return submitted($, text);
  await keep($, text);
  void joinWords($, api).catch(() => undefined);
  return true;
}

/** Words the turn ended without taking in start the next one. */
export async function settleWords($: EngineInterface): Promise<void> {
  for (const text of await takeQueued($))
    if (!(await submitted($, text))) $.ui.toast(`Sidecar could not hand your words to this conversation: ${text}`);
}

// The chat tells a channel note the user wrote from words they typed by this shape, which only the mod gives a row.
export const registerWords = (on: On, api: string): void => {
  on(
    "session.append",
    { door: "prompt", origin: { kind: "plugin", name: "sidecar", asUser: true } },
    async ($, e, next) => {
      const [block, ...rest] = e.message.content;
      const said = block?.type === "text" && !rest.length ? block.text : undefined;
      const text = typeof said === "string" ? said : undefined;
      const blocks = text && (await read($, notes)).includes(text) ? ChannelNote.blocksOf(text) : undefined;
      await owe($, { api, text: text ?? "", isNote: !!blocks }).catch(() => undefined);
      if (!text || !blocks) return next(e);
      await update($, notes, spent(text));
      const content = blocks.map((one) => ({ type: "text" as const, text: one }));
      return next({ ...e, message: { ...e.message, content } });
    },
  ).catch(($, _e, next) => tellBroken($, { api, hook: "session.append", next }));
};
