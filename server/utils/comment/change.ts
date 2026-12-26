import type { ReviewThread, ThreadAnchor, ThreadReply } from "../../../shared/types/artifact";
import { mintId } from "../../../shared/utils/text.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { isObject } from "../../../lib/text.ts";
import { StoredComments } from "./store.ts";
import { readRecord, writeRecord } from "../web/records.ts";
import { Ask } from "../workstream/ask.ts";

const toReply = (raw: unknown): ThreadReply | undefined => {
  if (!isObject(raw) || typeof raw.id !== "string" || typeof raw.body !== "string") return undefined;
  return {
    id: raw.id,
    by: typeof raw.by === "string" ? raw.by : "user",
    at: typeof raw.at === "string" ? raw.at : "",
    body: raw.body,
  };
};

export const toAnchor = (raw: unknown): ThreadAnchor | undefined => {
  if (!isObject(raw)) return undefined;
  const label = typeof raw.label === "string" ? raw.label : undefined;
  const page = typeof raw.page === "string" ? raw.page : undefined;
  const quote = typeof raw.quote === "string" ? raw.quote : undefined;
  const sel = typeof raw.sel === "string" ? raw.sel : undefined;
  const text = typeof raw.text === "string" ? raw.text : undefined;
  return label || quote || sel || text ? { label, page, quote, sel, text } : undefined;
};

const toThread = (raw: unknown): ReviewThread | undefined => {
  if (!isObject(raw) || typeof raw.id !== "string" || typeof raw.n !== "number") return undefined;
  const replies = Array.isArray(raw.replies)
    ? raw.replies.map(toReply).filter((r): r is ThreadReply => Boolean(r))
    : [];
  const ask = Ask.parse(raw.ask);
  return {
    id: raw.id,
    n: raw.n,
    by: typeof raw.by === "string" ? raw.by : "user",
    at: typeof raw.at === "string" ? raw.at : "",
    updated: typeof raw.updated === "string" ? raw.updated : undefined,
    body: typeof raw.body === "string" ? raw.body : "",
    status: raw.status === "resolved" ? "resolved" : "open",
    anchor: toAnchor(raw.anchor),
    replies,
    ...filled({ ask }),
  };
};

export const threadsOf = (raw: unknown): ReviewThread[] => {
  return Array.isArray(raw) ? raw.map(toThread).filter((t): t is ReviewThread => Boolean(t)) : [];
};

const nowIso = (): string => {
  return new Date().toISOString();
};

export type ArtifactReviewFail = "invalid" | "not-found";

interface ThreadChangeInput {
  action: "create" | "reply" | "resolve";
  anchor?: ThreadAnchor;
  body?: string;
  by?: string;
  id?: string;
  threads: ReviewThread[];
}

export type ThreadChange =
  { ok: true; thread?: ReviewThread; threads: ReviewThread[] } | { ok: false; reason: ArtifactReviewFail };

const changeThreads = (input: ThreadChangeInput): ThreadChange => {
  const { threads } = input;

  if (input.action === "create") {
    const body = input.body?.trim();
    if (!body) return { ok: false, reason: "invalid" };
    const thread: ReviewThread = {
      id: mintId(8),
      n: Math.max(0, ...threads.map((one) => one.n)) + 1,
      by: "user",
      at: nowIso(),
      updated: nowIso(),
      body,
      status: "open",
      anchor: input.anchor,
      replies: [],
    };
    const next = [...threads, thread];
    return { ok: true, thread, threads: next };
  }

  if (!input.id) return { ok: false, reason: "invalid" };
  const at = threads.findIndex((one) => one.id === input.id);
  const held = threads[at];
  if (at < 0 || !held) return { ok: false, reason: "not-found" };

  if (input.action === "resolve") {
    const thread: ReviewThread = { ...held, status: "resolved", updated: nowIso() };
    const next = threads.map((one, i) => (i === at ? thread : one));
    return { ok: true, thread, threads: next };
  }

  const body = input.body?.trim();
  if (!body) return { ok: false, reason: "invalid" };
  const reply: ThreadReply = { id: mintId(8), by: input.by || "user", at: nowIso(), body };
  const thread: ReviewThread = {
    ...held,
    updated: nowIso(),
    replies: [...held.replies, reply],
  };
  const next = threads.map((one, i) => (i === at ? thread : one));
  return { ok: true, thread, threads: next };
};

export const applyReview = (input: Omit<ThreadChangeInput, "threads"> & { path: string }): ThreadChange => {
  const change = changeThreads({ ...input, threads: threadsOf(StoredComments.read(input.path)) });
  if (change.ok) StoredComments.write(input.path, change.threads);
  return change;
};

export const applyWebReview = (input: Omit<ThreadChangeInput, "threads"> & { slug: string }): ThreadChange => {
  const record = readRecord(input.slug);
  if (!record) return { ok: false, reason: "not-found" };
  const change = changeThreads({ ...input, threads: threadsOf(record.threads) });
  if (change.ok) writeRecord({ ...record, threads: change.threads });
  return change;
};
