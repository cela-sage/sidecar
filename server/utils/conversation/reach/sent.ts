import { createHash } from "node:crypto";
import type { SentAnswer } from "../../../../shared/types/conversation/sent.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { ChannelNote } from "../../../../shared/utils/channel/note.ts";
import { OwnPage } from "../../artifact/own-page.ts";
import { Env } from "../../../../lib/env.ts";

interface SentWords {
  key: string;
  text: string;
}

export interface Sending extends SentWords {
  beside?: string;
  isAnswer: boolean;
  isHandover: boolean;
  isRaised: boolean;
  fromPlugin?: string;
}

interface Kept extends Omit<Extract<SentAnswer, { isSent: true }>, "isSent"> {
  until: number;
}

const kept = new Map<string, Kept[]>();

const idOf = ({ key, text }: SentWords): string => createHash("sha256").update(`${key}\n${text.trim()}`).digest("hex");

const prune = (now: number): void => {
  for (const [id, list] of kept) {
    const live = list.filter((one) => one.until > now);
    if (live.length) kept.set(id, live);
    else kept.delete(id);
  }
};

const record = ({ key, text, beside, isAnswer, isHandover, isRaised, fromPlugin }: Sending): void => {
  const now = Date.now();
  prune(now);
  const isHis = fromPlugin === OwnPage.ORIGIN || fromPlugin === ChannelNote.HIS;
  const isNote = ChannelNote.isNote(fromPlugin);
  const id = idOf({ key, text });
  kept.set(id, [
    ...(kept.get(id) ?? []),
    { isAnswer, isHandover, isHis, isNote, isRaised, until: now + Env.message.sentMs, ...filled({ beside }) },
  ]);
};

const take = (sent: SentWords): SentAnswer => {
  prune(Date.now());
  const id = idOf(sent);
  const [first, ...rest] = kept.get(id) ?? [];
  if (!first) return { isSent: false };
  if (rest.length) kept.set(id, rest);
  else kept.delete(id);
  const { until: _until, ...said } = first;
  return { isSent: true, ...said };
};

export const Sent = { record, take };
