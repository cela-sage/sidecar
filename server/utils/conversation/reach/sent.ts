import { createHash } from "node:crypto";
import z from "zod";
import type { SentAnswer } from "../../../../shared/types/conversation/sent.ts";
import { ChannelNote } from "../../../../shared/utils/channel/note.ts";
import { OwnPage } from "../../artifact/own-page.ts";

export interface Sending {
  key: string;
  text: string;
  fromPlugin?: string;
}

interface Kept {
  isHis: boolean;
  isNote: boolean;
  until: number;
}

const kept = new Map<string, Kept[]>();

const idOf = ({ key, text }: Omit<Sending, "fromPlugin">): string =>
  createHash("sha256").update(`${key}\n${text.trim()}`).digest("hex");

const prune = (now: number): void => {
  for (const [id, list] of kept) {
    const live = list.filter((one) => one.until > now);
    if (live.length) kept.set(id, live);
    else kept.delete(id);
  }
};

// Only routes that passed the page check set these, so the server's record says whose words they are and whether a channel's note holds them.
const record = ({ key, text, fromPlugin }: Sending): void => {
  const now = Date.now();
  prune(now);
  const ms = z.coerce.number().positive().catch(120_000).parse(process.env.SIDECAR_SENT_MS);
  const isHis = fromPlugin === OwnPage.ORIGIN || fromPlugin === ChannelNote.HIS;
  const isNote = ChannelNote.isNote(fromPlugin);
  const id = idOf({ key, text });
  kept.set(id, [...(kept.get(id) ?? []), { isHis, isNote, until: now + ms }]);
};

// Answered once, so a copy replayed from a transcript finds nothing.
const take = (sent: Omit<Sending, "fromPlugin">): SentAnswer => {
  prune(Date.now());
  const id = idOf(sent);
  const [first, ...rest] = kept.get(id) ?? [];
  if (!first) return { isSent: false };
  if (rest.length) kept.set(id, rest);
  else kept.delete(id);
  return { isSent: true, isHis: first.isHis, isNote: first.isNote };
};

export const Sent = { record, take };
