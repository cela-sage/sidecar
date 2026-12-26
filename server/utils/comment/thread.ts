import { stemOf } from "../../../lib/file.ts";
import { isRecord, splitLines } from "../../../lib/text.ts";
import { isWebRecord, readRecord, writeRecord } from "../web/records.ts";
import { StoredComments } from "./store.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { Thread } from "../../../shared/types/workstream/state.ts";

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
  if (opens.length) {
    out.push(`\nAnswer one:   sidecar comments ${slug} --reply <n> "..."`);
    out.push(`Close one:    sidecar comments ${slug} --resolve <n> "what changed"`);
  }
  return out.join("\n");
};

const reply = ({ path, n, body, resolve }: { path: string; n: string; body: string; resolve: boolean }): Thread => {
  const threads = read(path);
  const thread = threads.find((t) => String(t.n) === n);
  if (!thread) throw new Refusal(`no comment #${n} on this artifact`);
  if (body) {
    const replies = asThreads(thread.replies);
    thread.replies = [...replies, { id: `c${replies.length + 1}${n}`, by: "claude", at: now(), body }];
  }
  if (resolve) {
    thread.status = "resolved";
    thread.resolvedBy = "claude";
  }
  thread.updated = now();
  write(path, threads);
  return thread;
};

export const Threads = { read, render, reply, write };
