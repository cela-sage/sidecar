import type { ArtifactFormat, ReviewThread, ThreadAnchor, ThreadReply } from "../../../shared/types/artifact";
import { mintId } from "../../../shared/utils/text.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { hasLegacyBlock, MD_SEED, withoutLegacyBlock } from "../../../lib/comment.ts";
import { isObject } from "../../../lib/text.ts";
import { Json } from "../../../lib/json.ts";
import { StoredComments } from "./store.ts";
import { readRecord, writeRecord } from "../web/records.ts";
import { Ask } from "../workstream/ask.ts";

export const RV_LAYER_START = /<!-- rv:start -->/;
export const RV_SEED = /<script type="application\/json" id="rv-seed">([\s\S]*?)<\/script>/;
export const MD_SEED_START = "<!-- rv:seed\n";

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

const seedOf = (text: string, format: ArtifactFormat): string | undefined => {
  return format === "md" ? MD_SEED.exec(text)?.[2] : RV_SEED.exec(text)?.[1];
};

export const threadsOf = (raw: unknown): ReviewThread[] => {
  return Array.isArray(raw) ? raw.map(toThread).filter((t): t is ReviewThread => Boolean(t)) : [];
};

// A half-written seed block reads as no threads rather than crashing the route.
export const parseThreads = (text: string, format: ArtifactFormat): ReviewThread[] => {
  const captured = seedOf(text, format);
  if (!captured) return [];
  const doc = Json.of(captured);
  return threadsOf(isObject(doc) ? doc.threads : undefined);
};

// A .md has nothing to install first, so no block is an empty one; an unreadable block is still refused.
const parseSeed = (text: string, format: ArtifactFormat): Record<string, unknown> | undefined => {
  if (format === "md" && !MD_SEED.test(text)) return { v: 1, threads: [] };
  const captured = seedOf(text, format);
  if (!captured) return undefined;
  const doc = Json.of(captured);
  return isObject(doc) ? doc : undefined;
};

interface WriteSeedInput {
  format: ArtifactFormat;
  seed: Record<string, unknown>;
  text: string;
}

// `-->` in a comment body would end the block early; the escape reads back as the same text.
const mdBlockOf = (seed: Record<string, unknown>): string =>
  `${MD_SEED_START}${JSON.stringify(seed).replace(/-->/g, "--\\u003e")}\n-->\n`;

// Replacer functions, not strings: a `$&` typed into a comment would otherwise be expanded by String.replace.
const writeSeed = ({ format, seed, text }: WriteSeedInput): string => {
  if (format === "md") {
    const block = mdBlockOf(seed);
    return MD_SEED.test(text) ? text.replace(MD_SEED, () => block) : `${text.replace(/\n*$/, "\n\n")}${block}`;
  }
  if (!RV_SEED.test(text)) return text;
  const json = JSON.stringify(seed).replace(/</g, "\\u003c");
  return text.replace(RV_SEED, () => `<script type="application/json" id="rv-seed">${json}</script>`);
};

const nowIso = (): string => {
  return new Date().toISOString();
};

export type ArtifactReviewFail = "invalid" | "not-found" | "no-seed";

export type ArtifactReviewOutcome =
  | { ok: true; text: string; thread?: ReviewThread; threads: ReviewThread[] }
  | { ok: false; reason: ArtifactReviewFail };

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

export const applyReviewChange = (input: {
  action: "create" | "reply" | "resolve";
  anchor?: ThreadAnchor;
  body?: string;
  by?: string;
  format: ArtifactFormat;
  id?: string;
  text: string;
}): ArtifactReviewOutcome => {
  const seed = parseSeed(input.text, input.format);
  if (!seed) return { ok: false, reason: "no-seed" };
  const threads = Array.isArray(seed.threads)
    ? seed.threads.map(toThread).filter((t): t is ReviewThread => Boolean(t))
    : [];
  const change = changeThreads({ ...input, threads });
  if (!change.ok) return change;
  const text = writeSeed({ format: input.format, seed: { ...seed, threads: change.threads }, text: input.text });
  return { ...change, text };
};

/** A document outside the artifacts folder keeps its threads in Sidecar's store, and its text changes only to lose an old block. */
export const applyStoredReview = (
  input: Omit<ThreadChangeInput, "threads"> & { path: string; text: string },
): ArtifactReviewOutcome => {
  const doc = StoredComments.read(input.path, input.text);
  const change = changeThreads({ ...input, threads: threadsOf(doc?.threads) });
  if (!change.ok) return change;
  StoredComments.write(input.path, { ...doc, threads: change.threads });
  return { ...change, text: hasLegacyBlock(input.text) ? withoutLegacyBlock(input.text) : input.text };
};

export const applyWebReview = (input: Omit<ThreadChangeInput, "threads"> & { slug: string }): ThreadChange => {
  const record = readRecord(input.slug);
  if (!record) return { ok: false, reason: "not-found" };
  const change = changeThreads({ ...input, threads: threadsOf(record.threads) });
  if (change.ok) writeRecord({ ...record, threads: change.threads });
  return change;
};
