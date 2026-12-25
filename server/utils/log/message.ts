import { Log } from "../../../lib/log/index.ts";
import type { MessageFact } from "../../../shared/types/log.ts";
import type { Delivery } from "../../../shared/types/conversation/status.ts";

export interface DeliveredMessage {
  by: NonNullable<MessageFact["by"]>;
  key: string;
  ms: number;
  sent: Delivery;
}

// Messages reach a conversation in the order they were sent, so the oldest one not read yet is the one it reads.
const unread = new Map<string, number[]>();
const unanswered = new Map<string, number>();

const delivered = ({ by, key: given, ms, sent }: DeliveredMessage): void => {
  if (!sent.delivered) return Log.note({ kind: "message", did: "lost", by, key: given, ms, why: sent.reason });
  const key = sent.session;
  const now = Date.now();
  unread.set(key, [...(unread.get(key) ?? []), now]);
  if (by === "you" && !unanswered.has(key)) unanswered.set(key, now);
  Log.note({ kind: "message", did: "sent", by, key, ms });
};

/** The conversation took it in, where one typed in its own terminal was never sent from here. */
const read = (key: string): void => {
  const [sentAt, ...later] = unread.get(key) ?? [];
  if (!sentAt) return;
  if (later.length) unread.set(key, later);
  else unread.delete(key);
  Log.note({ kind: "message", did: "read", key, ms: Date.now() - sentAt });
};

/** The conversation texted the user, which counts from the first message still without an answer. */
const answered = (key: string): void => {
  const askedAt = unanswered.get(key);
  if (!askedAt) return;
  unanswered.delete(key);
  Log.note({ kind: "message", did: "answered", key, ms: Date.now() - askedAt });
};

const moved = (from: string, to: string): void => {
  const waiting = unread.get(from);
  const askedAt = unanswered.get(from);
  if (waiting) unread.set(to, waiting);
  if (askedAt) unanswered.set(to, askedAt);
  unread.delete(from);
  unanswered.delete(from);
};

export const MessageLog = { answered, delivered, moved, read };
