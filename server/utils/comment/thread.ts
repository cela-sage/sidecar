import { stemOf } from "../../../lib/file.ts";
import { isRecord, splitLines } from "../../../lib/text.ts";
import { isWebRecord, readRecord, writeRecord } from "../web/records.ts";
import { StoredComments } from "./store.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { Thread } from "../../../shared/types/workstream/state.ts";
import { mintId } from "../../../shared/utils/text.ts";

export interface ThreadAnswer {
  n: number;
  text?: string;
  resolve?: boolean;
}

const asThreads = (value: unknown): Thread[] => {
  if (!Array.isArray(value)) return [];
  const threads = value.filter(isRecord);
  if (threads.length < value.length)
    console.error(`[threads] ${value.length - threads.length} entries that are not threads are left out`);
  return threads;
};

const now = (): string => new Date().toISOString().replace(/\.\d{3}Z$/, "Z");

const read = (path: string): Thread[] =>
  asThreads(isWebRecord(path) ? readRecord(stemOf(path))?.threads : StoredComments.read(path));

const write = (path: string, threads: Thread[]): void => {
  if (!isWebRecord(path)) return StoredComments.write(path, threads);
  const site = readRecord(stemOf(path));
  if (!site) throw new Refusal(`no web entry at ${path}`);
  writeRecord({ ...site, threads });
};

const render = (threads: Thread[], slug: string): string => {
  const opens = threads.filter((t) => t.status !== "resolved");
  const out = [`${slug}  ${opens.length} open, ${threads.length - opens.length} resolved`];
  if (!threads.length) return [...out, "\nNo comments. Nothing is blocking you."].join("\n");
  const user = SidecarConfig.read().user || "User";
  for (const thread of threads) {
    const anchor = isRecord(thread.anchor) ? thread.anchor : {};
    const page = anchor.page ? ` on ${anchor.page}` : "";
    out.push(
      `\n#${thread.n}  ${(thread.status === "resolved" ? "resolved" : "open").padEnd(8)}  ${anchor.label || "the page"}${page}`,
    );
    if (anchor.quote) out.push(`    quoting: ${anchor.quote}`);
    for (const message of [thread, ...asThreads(thread.replies)]) {
      const who = message.by === "claude" ? "Claude" : user;
      const [first = "", ...rest] = splitLines(String(message.body || "").trimEnd());
      out.push(`    ${who}: ${first}`, ...rest.map((line) => `    ${" ".repeat(Array.from(who).length)}  ${line}`));
    }
  }
  return out.join("\n");
};

const answered = (thread: Thread, { text = "", resolve }: ThreadAnswer): Thread => {
  const at = now();
  const reply = { id: mintId(8), by: "claude", at, body: text };
  return {
    ...thread,
    ...(text ? { replies: [...asThreads(thread.replies), reply] } : {}),
    ...(resolve ? { status: "resolved", resolvedBy: "claude" } : {}),
    updated: at,
  };
};

/** Saves every answer or, where one can't be saved, none, so an agent never has to work out which went in. */
const answer = (path: string, answers: ThreadAnswer[]): Thread[] => {
  let threads = read(path);
  for (const one of answers) {
    if (!threads.some(({ n }) => n === one.n))
      throw new Refusal(`There is no comment #${one.n} on this page, so none of your answers was saved`);
    if (!one.text && !one.resolve)
      throw new Refusal(`Your answer to #${one.n} has no \`text\` and no \`resolve\`, so none of them was saved`);
    threads = threads.map((thread) => (thread.n === one.n ? answered(thread, one) : thread));
  }
  write(path, threads);
  return threads.filter(({ n }) => answers.some((one) => one.n === n));
};

export const Threads = { answer, read, render, write };
