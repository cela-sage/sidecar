import { uniq } from "es-toolkit";
import type { Channel, ChannelLine, ChannelPost } from "~~/shared/types/channel";
import { Plain } from "../../../shared/utils/plain.ts";
import { When } from "../../../shared/utils/when.ts";
import type { ConversationBlock } from "../conversation/blocks.ts";
import { ChannelCast, type Cast, type Speaker } from "./cast.ts";
import { ChannelEvent, type NoteItem, type ToldLine } from "./event.ts";
import { ChannelPosted, type ChannelContext, type PostItem } from "./post.ts";

export type ChannelItem = NoteItem | PostItem;

export interface DmItem {
  id: string;
  pair: [Speaker, Speaker];
  names: string;
  last: string;
  at: string;
  messages: { at: string; from: Speaker; text: string }[];
}

export interface StreamOptions {
  channel: Channel;
  cast: Cast;
  since?: string;
  now?: Date;
  /** Leaves out who came and went, where the posts already tell it. */
  isQuiet?: boolean;
}

export interface PaneOptions {
  channel: Channel;
  cast: Cast;
  root: string;
}

const { namesOf, speaker, you } = ChannelCast;

const contextOf = (channel: Channel, cast: Cast): ChannelContext => ({
  channel,
  cast,
  raised: new Set(channel.raised),
});

const headOf = (channel: Channel, id: string): ChannelPost | undefined =>
  channel.lines.find((one): one is ChannelPost => one.kind === "post" && one.id === id && !one.thread);

const isTold = (line: ChannelLine): line is ChannelPost | ToldLine => line.kind === "post" || ChannelEvent.isTold(line);

const firstNewOf = (lines: ChannelLine[], since?: string): string | undefined =>
  since
    ? lines.filter(isTold).find((line) => line.at > since && !(line.kind === "post" && line.by === you.key))?.id
    : undefined;

const GROUP_MS = 5 * 60_000;

const followsOn = (previous: ChannelItem | undefined, post: PostItem): boolean =>
  previous?.kind === "post" &&
  previous.speaker.key === post.speaker.key &&
  Date.parse(post.at) - Date.parse(previous.at) <= GROUP_MS;

// Who joined or left only means something on the day it happened, so older system lines leave the stream and stay in the CLI's history.
// A reply sent to the channel too is drawn once, in its thread.
const streamOf = ({ channel, cast, since, now = new Date(), isQuiet = false }: StreamOptions): ChannelItem[] => {
  const context = contextOf(channel, cast);
  const shown = channel.lines
    .filter(isTold)
    .filter((line) => (line.kind === "post" ? !line.thread : !isQuiet && When.isToday(line.at, now)));
  const first = firstNewOf(shown, since);
  const items: ChannelItem[] = [];
  let run: ToldLine[] = [];
  let day = "";
  const settle = (): void => {
    items.push(...ChannelEvent.noteOf(run, context));
    run = [];
  };
  for (const line of shown) {
    const on = When.named(line.at, now);
    if (on !== day) {
      settle();
      day = on;
      items.push({ kind: "note", id: `day:${line.id}`, text: on });
    }
    if (line.id === first) {
      settle();
      items.push({ kind: "note", id: `new:${line.id}`, text: "New" });
    }
    if (line.kind === "post") {
      settle();
      items.push(ChannelPosted.of(line, context));
    } else run.push(line);
  }
  settle();
  return items;
};

const paneOf = ({ channel, cast, root }: PaneOptions): ChannelItem[] => {
  const context = contextOf(channel, cast);
  const head = headOf(channel, root);
  if (!head) return [];
  const replies = channel.threads[root] ?? [];
  const asked = [head, ...replies].filter((one) => one.reach.boss && !!one.answered);
  const items: ChannelItem[] = [ChannelPosted.of(head, context)];
  for (const reply of replies) {
    const answered = reply.by === you.key ? asked.filter((one) => one.answered === reply.at) : [];
    const picked = uniq(answered.map((one) => one.by)).filter((key) => reply.reach.notified.includes(key));
    const post = ChannelPosted.of(reply, context);
    items.push({ ...post, isFollowing: followsOn(items.at(-1), post) });
    if (picked.length)
      items.push({
        kind: "note",
        id: `picked:${reply.id}`,
        text: `${namesOf(cast, picked)} picked it up`,
      });
  }
  return items;
};

const holding = (channel: Channel, held: ChannelPost[]): Channel => {
  const threads = { ...channel.threads };
  for (const one of held) if (one.thread) threads[one.thread] = [...(threads[one.thread] ?? []), one];
  return { ...channel, lines: [...channel.lines, ...held.filter((one) => !one.thread)], threads };
};

const rootOf = (channel: Channel, id: string): string | undefined => {
  if (headOf(channel, id)) return id;
  return Object.entries(channel.threads).find(([, replies]) => replies.some((one) => one.id === id))?.[0];
};

const latestOf = (channel: Channel): string | undefined =>
  [...channel.lines, ...Object.values(channel.threads).flat()]
    .map((one) => one.at)
    .sort()
    .at(-1);

const crewOf = (channel: Channel, cast: Cast): Speaker[] =>
  channel.members.map((one) => speaker(cast, one.key)).sort(ChannelCast.byName);

const dmsOf = (channel: Channel, cast: Cast): DmItem[] =>
  channel.dms.map(({ pair: [a, b], messages }) => {
    const pair: [Speaker, Speaker] = [speaker(cast, a), speaker(cast, b)];
    const last = messages.at(-1);
    return {
      id: `${a}:${b}`,
      pair,
      names: `${pair[0].name} and ${pair[1].name}`,
      last: Plain.of(last?.text ?? ""),
      at: last?.at ?? "",
      messages: messages.map(({ at, from, text }) => ({ at, from: speaker(cast, from), text })),
    };
  });

/** What two agents wrote each other, as the chat it is, with the message a search found marked. */
const blocksOf = (messages: DmItem["messages"], mark?: string): ConversationBlock[] =>
  messages.map(({ at, from, text }, place) => {
    const id = `${at}:${place}`;
    return {
      by: from,
      isNamed: true,
      key: id,
      kind: "said",
      turn: { at: Date.parse(at), kind: "message", role: "assistant", row: id, text },
      ...(at === mark ? { isMarked: true } : {}),
    };
  });

const closedOf = (channel: Channel, cast: Cast): string => {
  const archive = channel.lines.findLast((one) => one.kind === "archive");
  const by = archive?.by && archive.by !== you.key ? speaker(cast, archive.by).name : undefined;
  const lead = by ? `${by} archived ${channel.title}, so` : `${channel.title} is archived, so`;
  return `${lead} its channel is read only. Restore brings it back with its history.`;
};

export const ChannelView = {
  blocksOf,
  closedOf,
  crewOf,
  dmsOf,
  firstNewOf,
  holding,
  latestOf,
  paneOf,
  rootOf,
  streamOf,
};
