import { Refusal } from "../../../lib/refusal.ts";
import type { Channel, ChannelLine, ReactionNote, Taken } from "../../../shared/types/channel.ts";
import { When } from "../../../shared/utils/when.ts";
import { Members } from "./members.ts";
import type { Author } from "./reach.ts";
import { ChannelStore } from "./store.ts";
import { ChannelSync, type Synced } from "./sync.ts";
import { ChannelView } from "./view.ts";

export interface TakeInput {
  given: string;
  reader: Author;
  upto?: string;
  fresh?: boolean;
}

interface Read {
  lines: ChannelLine[];
  reactions: ReactionNote[];
}

/** The channel as the page shows it, which marks nothing as read. */
export const read = (given: string): Channel => {
  const { file, folded, sessions } = ChannelSync.sync(given);
  return ChannelView.of({
    slug: file.slug,
    title: file.title,
    folded,
    members: Members.of(folded, sessions),
    removed: Members.removedOf(folded, sessions),
  });
};

const outsideRead = ({ file, folded }: Synced, { reader, upto }: TakeInput): ChannelLine[] => {
  const token = upto ? folded.posts.get(upto)?.reach.outside.find((one) => one.key === reader.by) : undefined;
  if (!upto || !token)
    throw new Refusal(`you are not in #${file.slug}, so you read it only from a message that mentions you`, 2);
  if (token.read) throw new Refusal(`you spent your one read of #${file.slug} at ${When.stamp(token.read)}`, 2);
  ChannelStore.append(file.slug, { kind: "read", key: reader.by, upto, post: upto });
  return folded.lines.slice(0, folded.lines.findIndex((one) => one.id === upto) + 1);
};

const memberRead = ({ file, folded }: Synced, { reader, upto, fresh }: TakeInput): Read => {
  const end = upto ? folded.lines.findIndex((one) => one.id === upto) : folded.lines.length - 1;
  if (upto && end < 0) throw new Refusal(`no line ${upto} in #${file.slug}`, 2);
  const cursor = folded.reads.get(reader.by);
  const start = fresh ? folded.lines.findIndex((one) => one.id === cursor) + 1 : 0;
  const last = folded.lines.at(-1);
  const reactions = upto ? [] : ChannelView.reactionsFor(folded, reader.by);
  if (!upto && last && (cursor !== last.id || reactions.length))
    ChannelStore.append(file.slug, { kind: "read", key: reader.by, upto: last.id });
  return { lines: folded.lines.slice(start, end + 1), reactions };
};

/** What an agent reads of a channel, which moves its mark up to there. */
export const take = (input: TakeInput): Taken => {
  const synced = ChannelSync.sync(input.given);
  const { file, folded, sessions } = synced;
  const members = Members.of(folded, sessions);
  const { who, by } = input.reader;
  const isInside = who === "YOU" || who === "UNSEATED" || who === "EA" || members.some((one) => one.key === by);
  const read = isInside ? memberRead(synced, input) : { lines: outsideRead(synced, input), reactions: [] };
  const removed = Members.removedOf(folded, sessions);
  return { slug: file.slug, title: file.title, archived: folded.archived, members, removed, ...read };
};
