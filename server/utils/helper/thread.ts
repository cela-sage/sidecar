import { Refusal } from "../../../lib/refusal.ts";
import type { ChannelPost } from "../../../shared/types/channel.ts";
import type { MessageAttachment } from "../../../shared/types/conversation/turn/message.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { Helper } from "../../../shared/types/helper.ts";
import { MessageTool } from "../../../shared/utils/conversation/message/tool.ts";
import { HelperJob } from "../../../shared/utils/helper.ts";
import { ChannelStore, type NewEntry } from "../channel/store.ts";
import { ChannelSync } from "../channel/sync.ts";
import { ClaudeBook } from "../claude/book.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { Background } from "../conversation/process/background.ts";
import { LiveTurns, type LiveTurned } from "../conversation/turn/live.ts";
import type { TurnKind } from "../conversation/turn/chat.ts";
import { isIdle } from "../conversation/turn/idle.ts";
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

// One that was just started or written to is idle for a moment before its turn begins.
const STILL_AFTER_MS = 60_000;
const WORKS = new Set<TurnKind | undefined>(["acting", "message", "narration"]);

/** One that ends its turn with no message is still heard, through its last words. */
const closed = async (helper: Helper, key: string): Promise<void> => {
  const answer = LiveTurns.recent(key).findLast(({ kind }) => kind === "answer");
  if (!answer || answered.get(key) === answer.at || answer.text.trim() === MessageTool.DONE) return;
  answered.set(key, answer.at);
  await text({ helper, key, text: answer.text });
};

const newest = new Map<string, LiveTurned>();

/** Its turn is over with the job not done, so it waits for the user, unless something it started still runs. */
const rest = async (id: string, key: string): Promise<void> => {
  const last = newest.get(key);
  const runs = await Background.leftOf(key);
  const helper = HelperStore.of(id);
  if (!helper || newest.get(key) !== last || HelperJob.keyOf(helper) !== key) return;
  HelperStore.move(helper, { event: runs ? "resumed" : "stopped", runs });
};

/** Follows its turns. */
const heard = async (turned: LiveTurned): Promise<void> => {
  const { key, turns } = turned;
  const helper = HelperStore.byKey(key);
  const last = helper && turns.findLast(({ kind }) => kind === "end" || WORKS.has(kind));
  if (!last) return;
  newest.set(key, turned);
  if (turns.some(({ kind }) => kind === "end")) await closed(helper, key);
  if (HelperJob.keyOf(helper) !== key || newest.get(key) !== turned) return;
  if (last.kind === "end") await rest(helper.id, key);
  else HelperStore.move(HelperStore.of(helper.id) ?? helper, { event: "resumed" });
};

const isStill = (session: LiveSession): boolean =>
  isIdle(session) && Date.now() - (session.lastActive ?? 0) > STILL_AFTER_MS;

/** Looks at what no turn tells: a process that is gone, and an end that came while Sidecar did not listen. */
const settle = async (): Promise<void> => {
  const online = new Map(
    liveSessions({ scope: "live" }).flatMap((one) => (one.presence === "online" ? [[one.key, one]] : [])),
  );
  for (const helper of HelperStore.all().filter(HelperJob.isOpen)) {
    const key = HelperJob.keyOf(helper);
    if (ClaudeBook.isAway(key)) continue;
    const session = online.get(key);
    if (!session) HelperStore.move(helper, { event: "stopped" });
    else if (isStill(session)) await rest(helper.id, key);
  }
};

export const HelperThread = { heard, newestOf, of, post, react, reached, settle, text };
