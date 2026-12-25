import { Refusal } from "../../../lib/refusal.ts";
import type { ChannelPost } from "../../../shared/types/channel.ts";
import type { MessageAttachment } from "../../../shared/types/conversation/turn/message.ts";
import type { Helper } from "../../../shared/types/helper.ts";
import { ChannelStore, type NewEntry } from "../channel/store.ts";
import { ChannelSync } from "../channel/sync.ts";
import { LiveTurns, type LiveTurned } from "../conversation/turn/live.ts";
import { HelperFiles } from "./file.ts";
import { HelperStore } from "./store.ts";

export interface HelperPost extends Pick<ChannelPost, "attached" | "by" | "text" | "thread"> {
  room: string;
  /** The little one that hears it. */
  to?: string;
}

export interface HelperMessage {
  helper: Helper;
  key: string;
  text: string;
  attached?: MessageAttachment[];
}

export interface HelperReaction extends Pick<HelperMessage, "helper" | "key"> {
  emoji: string;
}

type Reached = Extract<NewEntry, { kind: "reach" }>;

const answered = new Map<string, number>();

const of = ({ id, room }: Pick<Helper, "id" | "room">): ChannelPost[] =>
  [...ChannelSync.refold(room).posts.values()].filter((one) => one.id === id || one.thread === id);

/** What a little one texted since anybody else last wrote, or its last message where that is nothing. */
const newestOf = (helper: Helper, key: string): string[] => {
  const posts = of(helper);
  const told = posts.slice(posts.findLastIndex(({ by }) => by !== key) + 1);
  const last = posts.findLast(({ by }) => by === key);
  return (told.length || !last ? told : [last]).map(({ text: words }) => words);
};

const read = (room: string, id: string): ChannelPost => {
  const folded = ChannelSync.refold(room);
  ChannelSync.changed(room, folded);
  const post = folded.posts.get(id);
  if (!post) throw new Error(`post ${id} did not land in #${room}`);
  return post;
};

const post = ({ room, to, ...said }: HelperPost): ChannelPost => {
  const mentions = { keys: to ? [to] : [], outside: [] };
  return read(room, ChannelStore.append(room, { kind: "post", mentions, ...said }).id);
};

/** Marks whether the little one took the words, as any channel marks who a post reached. */
const reached = ({
  room,
  id,
  key,
  isTold,
}: {
  room: string;
  id: string;
  key: string;
  isTold: boolean;
}): ChannelPost => {
  const nobody: Reached = { kind: "reach", post: id, notified: [], missed: [], repeated: [], asleep: [] };
  ChannelStore.append(room, { ...nobody, [isTold ? "notified" : "missed"]: [key] });
  return read(room, id);
};

/** What a little one texts the user lands in its thread, which is all that stays of it. */
const text = async ({ helper, key, text: words, attached = [] }: HelperMessage): Promise<void> => {
  const files = await HelperFiles.kept(helper, attached);
  post({
    room: helper.room,
    by: key,
    text: words,
    thread: helper.id,
    ...(files.length ? { attached: files } : {}),
  });
};

/** Its emoji goes on the newest message the user wrote in its thread. */
const react = ({ helper, key, emoji }: HelperReaction): void => {
  const last = of(helper).findLast((one) => one.by === "YOU");
  if (!last) throw new Refusal("the user has written nothing here yet, so there is no message to react to", 2);
  ChannelStore.append(helper.room, { kind: "react", post: last.id, by: key, emoji });
  ChannelSync.changed(helper.room);
};

/** One that ends its turn with no message is still heard, through its last words. */
const closed = async ({ key, turns }: LiveTurned): Promise<void> => {
  if (!turns.some(({ kind }) => kind === "end")) return;
  const helper = HelperStore.byKey(key);
  const answer = helper && LiveTurns.recent(key).findLast(({ kind }) => kind === "answer");
  if (!answer || answered.get(key) === answer.at) return;
  answered.set(key, answer.at);
  await text({ helper, key, text: answer.text });
};

export const HelperThread = { closed, newestOf, of, post, react, reached, text };
