import * as Events from "../../../lib/sidecar/events.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type {
  Channel,
  ChannelLine,
  ChannelMember,
  ChannelPost,
  ReactionNote,
  RemovedMember,
} from "../../../shared/types/channel.ts";
import type { Delivery, LiveSession, Moved } from "../../../shared/types/session.ts";
import { Emoji } from "../../../shared/utils/emoji.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Faces } from "../sessions/faces.ts";
import { deliver } from "../sessions/inbox.ts";
import { TaskFiles } from "../tasks/file.ts";
import { Crew } from "./crew.ts";
import { ChannelFold, type Folded } from "./fold.ts";
import { Guests } from "./guests.ts";
import { Members } from "./members.ts";
import { Reach, type Author, type Named, type NoteKind, type Speaker } from "./reach.ts";
import { ChannelStore } from "./store.ts";
import { ChannelSync, type Synced } from "./sync.ts";

export interface PostInput {
  given: string;
  author: Author;
  text: string;
  thread?: string;
  broadcast?: boolean;
}

export interface MoveInput extends Moved {
  kind: "clear" | "unclear";
}

export interface TakeInput {
  given: string;
  reader: Author;
  upto?: string;
  fresh?: boolean;
}

export interface ReactInput {
  given: string;
  author: Author;
  post: string;
  emoji: string;
  remove?: boolean;
}

export interface Reacted {
  post: ChannelPost;
  changed: boolean;
  first?: string;
}

export interface Taken {
  slug: string;
  title: string;
  archived: boolean;
  members: ChannelMember[];
  removed: RemovedMember[];
  lines: ChannelLine[];
  reactions: ReactionNote[];
}

interface Read {
  lines: ChannelLine[];
  reactions: ReactionNote[];
}

interface Turn {
  before: ChannelPost;
  after: ChannelPost;
  emoji: string;
  remove: boolean;
}

interface Told {
  kind: NoteKind;
  text: string;
  wakes: boolean;
}

const QUOTE_MAX = 140;

const read = (given: string): Channel => {
  const { file, folded, sessions } = ChannelSync.sync(given);
  return ChannelFold.view({
    slug: file.slug,
    title: file.title,
    folded,
    members: Members.of(folded, sessions),
    removed: Members.removedOf(folded, sessions),
  });
};

// A face outlives its conversation, so a drawn key with no session left is one that was removed.
const removedOf = (sessions: LiveSession[]): Named[] => {
  const known = new Set(sessions.map((one) => one.key));
  return [...Faces.all()].flatMap(([key, { name }]) => (known.has(key) ? [] : [{ key, name }]));
};

const rootOf = (folded: Folded, thread: string): ChannelPost => {
  const hit = folded.posts.get(thread);
  if (!hit) throw new Refusal(`no post ${thread} in this channel`, 2);
  return hit.thread ? (folded.posts.get(hit.thread) ?? hit) : hit;
};

const inThread = (folded: Folded, thread: string): ChannelPost[] =>
  [...folded.posts.values()].filter((one) => one.id === thread || one.thread === thread);

const raisedIn = (folded: Folded, thread: string): string[] => [
  ...new Set(
    inThread(folded, thread)
      .filter((one) => one.reach.boss && !one.answered)
      .map((one) => one.by),
  ),
];

const speakerOf = (by: string, members: ChannelMember[], sessions: LiveSession[]): Speaker => {
  const member = members.find((one) => one.key === by);
  const session = sessions.find((one) => one.key === by);
  const role = member?.role ?? (session?.name ? Titles.parse(session.name)?.role : undefined);
  const name = (member?.agent ?? session?.agent)?.name;
  return { by, ...(role ? { role } : {}), ...(name ? { name } : {}) };
};

const post = async ({ given, author, text, thread, broadcast = false }: PostInput): Promise<ChannelPost> => {
  const { file, folded, sessions } = ChannelSync.sync(given);
  if (broadcast && !thread)
    throw new Refusal("a reply goes to the channel too only from its thread: add --thread <id>", 2);
  const root = thread ? rootOf(folded, thread) : undefined;
  const members = Members.of(folded, sessions);
  const known = new Set(sessions.map((one) => one.key));
  const mentions = Reach.aim({
    slug: file.slug,
    author,
    text,
    members,
    left: Members.removedOf(folded, sessions).map(({ key, agent }) => ({ key, name: agent?.name })),
    everyone: sessions.flatMap(({ key, name, agent }) => {
      const project = name ? Titles.parse(name)?.token : undefined;
      return agent ? [{ key, name: agent.name, ...(project ? { project } : {}) }] : [];
    }),
    removed: removedOf(sessions),
    thread: root ? inThread(folded, root.id) : [],
    archived: folded.archived,
    isConversation: (key) => known.has(key),
  });
  const said = text.trim();
  const saved = ChannelStore.append(file.slug, {
    kind: "post",
    by: author.by,
    text: said,
    ...(root ? { thread: root.id } : {}),
    ...(root && broadcast ? { broadcast: true as const } : {}),
    mentions,
  });
  const answered = author.who === "YOU" && root ? raisedIn(folded, root.id) : [];
  const notes = new Map<string, NoteKind>([
    ...mentions.keys.map((key): [string, NoteKind] => [key, "member"]),
    ...mentions.outside.map((key): [string, NoteKind] => [key, "outside"]),
    ...answered.map((key): [string, NoteKind] => [key, "answer"]),
  ]);
  const asker = speakerOf(author.by, members, sessions);
  const speaker = Reach.speakerOf(asker);
  const handle = author.who === "YOU" || author.who === "EA" ? undefined : (asker.name ?? author.by);
  const from = author.by === "YOU" ? undefined : author.by;
  const offline = new Set(sessions.filter((one) => one.presence === "offline").map((one) => one.key));
  const results = await Promise.all(
    [...notes].map(async ([key, kind]) => {
      const note = Reach.note({
        kind,
        slug: file.slug,
        speaker,
        ...(handle ? { handle } : {}),
        text: said,
        post: saved.id,
        thread: root?.id ?? saved.id,
      });
      const sent = await deliver({ key, text: note, slug: file.slug, from, isRelay: false });
      return { key, sent };
    }),
  );
  const keysWhere = (is: (sent: Delivery) => boolean): string[] =>
    results.filter((one) => is(one.sent)).map((one) => one.key);
  const isRepeat = (sent: Delivery): boolean => !sent.delivered && sent.reason === "dropped-as-repeat";
  if (results.length)
    ChannelStore.append(file.slug, {
      kind: "reach",
      post: saved.id,
      notified: keysWhere((sent) => sent.delivered),
      missed: keysWhere((sent) => !sent.delivered && !isRepeat(sent)),
      repeated: keysWhere(isRepeat),
      asleep: results.map((one) => one.key).filter((key) => offline.has(key)),
    });
  const after = ChannelSync.refold(file.slug);
  ChannelSync.changed(file.slug, after);
  if (mentions.boss)
    Events.publish({
      topic: "channel.raised",
      data: { slug: file.slug, title: file.title, post: saved.id, from: author.by, text: said },
    });
  const posted = after.posts.get(saved.id);
  if (!posted) throw new Error(`post ${saved.id} did not land in #${file.slug}`);
  return posted;
};

const emojiOf = (asked: string): string => {
  const emoji = Emoji.parse(asked);
  if (emoji) return emoji;
  const word = asked.trim();
  const what = /^:.+:$/.test(word) ? `no emoji ${word}` : `${word} is not an emoji`;
  throw new Refusal(`${what}, so give the character or a shortcode like :eyes:`, 2);
};

const quoted = (text: string): string => {
  const plain = Plain.of(text);
  return plain.length > QUOTE_MAX ? `${plain.slice(0, QUOTE_MAX - 1)}…` : plain;
};

const turnNote = ({ before, after, emoji, remove }: Turn): Told | undefined => {
  const about = `on your post ${after.id}: "${quoted(after.text)}"`;
  const verdict = Emoji.verdictOf(emoji) ?? "seen";
  if (!before.answered && after.answered) return { kind: "answer", text: `${emoji} ${verdict}, ${about}`, wakes: true };
  if (before.answered && !after.answered) return { kind: "reopened", text: `${emoji} ${about}`, wakes: true };
  return remove ? undefined : { kind: "reaction", text: `${emoji} ${about}`, wakes: false };
};

const firstTaker = (post: ChannelPost, key: string): string | undefined => {
  const first = post.reactions?.find((one) => one.emoji === Emoji.TAKE)?.by[0];
  return first === key ? undefined : first;
};

// Only a yes or no on a raise wakes an offline author, since a finished agent woken for a 👀 costs budget and buys nothing.
const react = async ({ given, author, post: id, emoji: asked, remove = false }: ReactInput): Promise<Reacted> => {
  const emoji = emojiOf(asked);
  const { file, folded, sessions } = ChannelSync.sync(given);
  if (folded.archived) throw new Refusal(`#${file.slug} is archived, so its channel is read only`, 2);
  if (!Reach.isPrivileged(author) && !Members.of(folded, sessions).some((one) => one.key === author.by))
    throw new Refusal(`you are not in #${file.slug}, so you cannot react there`, 2);
  const before = folded.posts.get(id);
  if (!before) throw new Refusal(`no post ${id} in this channel`, 2);
  const has = !!before.reactions?.find((one) => one.emoji === emoji)?.by.includes(author.by);
  const first = emoji === Emoji.TAKE && !remove ? firstTaker(before, author.by) : undefined;
  if (remove ? !has : has) return { post: before, changed: false, ...(first ? { first } : {}) };
  ChannelStore.append(file.slug, { kind: remove ? "unreact" : "react", post: id, by: author.by, emoji });
  const posted = ChannelSync.refold(file.slug).posts.get(id);
  if (!posted) throw new Error(`post ${id} did not land in #${file.slug}`);
  const note = author.who === "YOU" && posted.by !== "YOU" ? turnNote({ before, after: posted, emoji, remove }) : undefined;
  if (note) {
    const sent = await deliver({
      key: posted.by,
      text: Reach.note({
        kind: note.kind,
        text: note.text,
        slug: file.slug,
        speaker: Reach.speakerOf({ by: author.by }),
        post: id,
        thread: posted.thread ?? id,
      }),
      slug: file.slug,
      isRelay: false,
      canWake: note.wakes,
    });
    if (sent.delivered && note.kind !== "reopened") ChannelStore.append(file.slug, { kind: "heard", post: id, emoji });
  }
  ChannelSync.changed(file.slug);
  const settled = ChannelSync.refold(file.slug).posts.get(id) ?? posted;
  return { post: settled, changed: true, ...(first ? { first } : {}) };
};

const outsideRead = ({ file, folded }: Synced, { reader, upto }: TakeInput): ChannelLine[] => {
  const token = upto ? folded.posts.get(upto)?.reach.outside.find((one) => one.key === reader.by) : undefined;
  if (!upto || !token)
    throw new Refusal(`you are not in #${file.slug}, so you read it only from a message that mentions you`, 2);
  const spent = token.read && new Date(token.read).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  if (spent) throw new Refusal(`you spent your one read of #${file.slug} on ${spent}`, 2);
  ChannelStore.append(file.slug, { kind: "read", key: reader.by, upto, post: upto });
  return folded.lines.slice(0, folded.lines.findIndex((one) => one.id === upto) + 1);
};

const memberRead = ({ file, folded }: Synced, { reader, upto, fresh }: TakeInput): Read => {
  const end = upto ? folded.lines.findIndex((one) => one.id === upto) : folded.lines.length - 1;
  if (upto && end < 0) throw new Refusal(`no line ${upto} in #${file.slug}`, 2);
  const cursor = folded.reads.get(reader.by);
  const start = fresh ? folded.lines.findIndex((one) => one.id === cursor) + 1 : 0;
  const last = folded.lines.at(-1);
  const reactions = upto ? [] : ChannelFold.reactionsFor(folded, reader.by);
  if (!upto && last && (cursor !== last.id || reactions.length))
    ChannelStore.append(file.slug, { kind: "read", key: reader.by, upto: last.id });
  return { lines: folded.lines.slice(start, end + 1), reactions };
};

const take = (input: TakeInput): Taken => {
  const synced = ChannelSync.sync(input.given);
  const { file, folded, sessions } = synced;
  const members = Members.of(folded, sessions);
  const { who, by } = input.reader;
  const isInside = who === "YOU" || who === "EA" || members.some((one) => one.key === by);
  const read = isInside ? memberRead(synced, input) : { lines: outsideRead(synced, input), reactions: [] };
  const removed = Members.removedOf(folded, sessions);
  return { slug: file.slug, title: file.title, archived: folded.archived, members, removed, ...read };
};

const memberOf = (key: string): string[] =>
  ChannelStore.slugs().filter((slug) => ChannelSync.refold(slug).joined.has(key));

const moved = ({ from, to, kind }: MoveInput): void => {
  for (const slug of memberOf(from)) {
    ChannelStore.append(slug, { kind, from, to, by: "YOU" });
    ChannelSync.changed(slug);
  }
};

const summary = (): Record<string, { raised: number }> => {
  const archived = new Set(
    TaskFiles.all()
      .filter((one) => Workstreams.isArchived(one.task.state))
      .map((one) => one.slug),
  );
  return Object.fromEntries(
    ChannelStore.slugs().map((slug) => [
      slug,
      { raised: archived.has(slug) ? 0 : ChannelFold.raisedOf(ChannelSync.refold(slug)).length },
    ]),
  );
};

export const Channels = {
  invite: Guests.invite,
  keyOf: Guests.keyOf,
  kill: Crew.kill,
  memberOf,
  moved,
  post,
  react,
  read,
  resume: Crew.resume,
  summary,
  take,
  uninvite: Guests.uninvite,
};
