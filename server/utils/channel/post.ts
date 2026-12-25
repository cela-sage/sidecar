import z from "zod";
import * as Events from "../../db/events.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { errorText } from "../../../lib/text.ts";
import type {
  Channel,
  ChannelLine,
  ChannelMember,
  ChannelPost,
  ReactionNote,
  Taken,
} from "../../../shared/types/channel.ts";
import type { Delivery, LiveSession, Moved } from "../../../shared/types/conversation/status.ts";
import { ChannelNote } from "../../../shared/utils/channel.ts";
import { Emoji } from "../../../shared/utils/emoji.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { TaskCaller } from "../workstream/caller.ts";
import { Domains } from "../project/domain.ts";
import { HelperWork } from "../helper/work.ts";
import { HeldChanges } from "../tasks/held-changes.ts";
import { TicketAnswers } from "../ticket/answers.ts";
import { TicketMentions } from "../ticket/mentions.ts";
import { Crew } from "./crew.ts";
import { ChannelFold, type Folded } from "./fold.ts";
import { Guests } from "./guests.ts";
import { Members } from "./members.ts";
import { ChannelOffline } from "./offline.ts";
import { ChannelRaised } from "../channels/raised.ts";
import { Reach, type Author, type Named, type NoteKind, type Speaker } from "./reach.ts";
import { ChannelStore } from "./store.ts";
import { ChannelSync, type Synced } from "./sync.ts";

export interface PostInput {
  given: string;
  author: Author;
  text: string;
  thread?: string;
  broadcast?: boolean;
  finished?: boolean;
  /** What the user can press to answer it, so only a post that raises something to them carries any. */
  options?: string[];
  isFromPage?: boolean;
}

export interface MoveInput extends Moved {
  kind: "clear" | "unclear" | "respawn" | "branch" | "move";
  by?: string;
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
  isFromPage?: boolean;
}

export interface Reacted {
  post: ChannelPost;
  changed: boolean;
  first?: string;
}

interface Read {
  lines: ChannelLine[];
  reactions: ReactionNote[];
}

const QUOTE_MAX = 140;
const DEBOUNCE_MS = 3000;
const pending = new Map<string, ReturnType<typeof setTimeout>>();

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

export interface ChannelSpeakerOptions {
  by: string;
  members: ChannelMember[];
  sessions: LiveSession[];
}

const speakerOf = ({ by, members, sessions }: ChannelSpeakerOptions): Speaker => {
  const name = (members.find((one) => one.key === by)?.agent ?? sessions.find((one) => one.key === by)?.agent)?.name;
  return { by, ...(name ? { name } : {}) };
};

const post = async ({
  given,
  author,
  text,
  thread,
  broadcast = false,
  finished = false,
  options = [],
  isFromPage = false,
}: PostInput): Promise<ChannelPost> => {
  const { file, folded, sessions } = ChannelSync.sync(given);
  if (Workstreams.isRoom(file.task))
    return await HelperWork.hear({ room: file.slug, author, text, ...(thread ? { thread } : {}) });
  if (broadcast && !thread)
    throw new Refusal("a reply goes to the channel too only from its thread: add --thread <id>", 2);
  if (finished && (author.who === "YOU" || author.who === "EA"))
    throw new Refusal("only an agent marks its own report as finished", 2);
  const root = thread ? rootOf(folded, thread) : undefined;
  const members = Members.of(folded, sessions);
  const known = new Set(sessions.map((one) => one.key));
  const mentions = Reach.aim({
    slug: file.slug,
    author,
    text,
    members,
    left: Members.removedOf(folded, sessions).map(({ key, agent }) => ({ key, name: agent?.name })),
    everyone: sessions.flatMap(({ key, seat, agent }) => {
      const token = Projects.find(seat?.project)?.token;
      return agent ? [{ key, name: agent.name, ...(token ? { project: token } : {}) }] : [];
    }),
    removed: removedOf(sessions),
    thread: root ? inThread(folded, root.id) : [],
    isDomain: Workstreams.isDomain(file.task),
    archived: folded.archived,
    isConversation: (key) => known.has(key),
    seatOf: (key) => Domains.seatOf(sessions.find((one) => one.key === key)?.seat),
  });
  if (options.length && !mentions.boss)
    throw new Refusal("--options are answers for the user to press, so the post needs @boss", 2);
  const said = text.trim();
  const saved = ChannelStore.append(file.slug, {
    kind: "post",
    by: author.by,
    text: said,
    ...(root ? { thread: root.id } : {}),
    ...(root && broadcast ? { broadcast: true as const } : {}),
    ...(finished ? { finished: true as const } : {}),
    ...(options.length ? { options } : {}),
    mentions,
  });
  const authorTitle = TaskCaller.titleByKey(author.by);
  TicketMentions.record({
    text: said,
    caller: { who: author.who, ...(authorTitle ? { from: authorTitle } : {}) },
    where: { kind: "channel", slug: file.slug, post: saved.id },
    id: saved.id,
  });
  if (author.who === "YOU" && root)
    for (const raise of inThread(folded, root.id))
      TicketAnswers.reply({ channel: file.slug, raise, answer: said, id: saved.id });
  const answered = author.who === "YOU" && root ? raisedIn(folded, root.id) : [];
  const notes = new Map<string, NoteKind>([
    ...mentions.keys.map((key): [string, NoteKind] => [key, "member"]),
    ...mentions.outside.map((key): [string, NoteKind] => [key, "outside"]),
    ...answered.map((key): [string, NoteKind] => [key, "answer"]),
  ]);
  const asker = speakerOf({ by: author.by, members, sessions });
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
      const sent = await deliver({
        key,
        text: note,
        slug: file.slug,
        from,
        isRelay: false,
        fromPlugin: isFromPage ? ChannelNote.HIS : ChannelNote.ORIGIN,
      });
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

const debounceMs = (): number =>
  z.coerce.number().nonnegative().catch(DEBOUNCE_MS).parse(process.env.SIDECAR_REACTION_DEBOUNCE_MS);

// The note marks its moment first, so a take-back while it is on its way never opens the raise.
const notify = async ({ slug, id, isFromPage }: { slug: string; id: string; isFromPage: boolean }): Promise<void> => {
  pending.delete(`${slug}/${id}`);
  const folded = ChannelSync.refold(slug);
  const post = folded.posts.get(id);
  if (!post) return;
  const yours = (post.reactions ?? []).flatMap(({ emoji, by }) => (by.includes("YOU") ? [emoji] : []));
  const given = yours.findLast((one) => Emoji.verdictOf(one));
  if (given) TicketAnswers.verdict({ channel: slug, raise: post, emoji: given });
  const raise = { channel: slug, post: id };
  const held = HeldChanges.isHeld(raise);
  if (!held && (folded.told.has(id) || !folded.answeredBy.has(id))) return;
  ChannelStore.append(slug, { kind: "told", post: id });
  const owed = new Set(folded.owed.filter((one) => one.post === id).map((one) => one.emoji));
  const stood = held ? yours : yours.filter((one) => owed.has(one));
  if (!stood.length) return;
  const verdict = Emoji.verdictOf(stood.findLast((one) => Emoji.verdictOf(one)) ?? "");
  const landed = held && verdict ? HeldChanges.settle(raise, verdict) : undefined;
  const text = `${stood.join(" ")}${verdict ? ` ${verdict},` : ""} on your post ${id}: "${quoted(post.text)}"${landed ? `. ${landed}` : ""}`;
  const sent = await deliver({
    key: post.by,
    text: Reach.note({
      kind: "answer",
      text,
      slug,
      speaker: Reach.speakerOf({ by: "YOU" }),
      post: id,
      thread: post.thread ?? id,
    }),
    slug,
    isRelay: false,
    fromPlugin: isFromPage ? ChannelNote.HIS : ChannelNote.ORIGIN,
  });
  if (sent.delivered) for (const emoji of stood) ChannelStore.append(slug, { kind: "heard", post: id, emoji });
};

const firstTaker = (post: ChannelPost, key: string): string | undefined => {
  const first = post.reactions?.find((one) => one.emoji === Emoji.TAKE)?.by[0];
  return first === key ? undefined : first;
};

// Only the user's first reaction on a waiting raise starts the note, since they are the one mentioned and the one the agent waits on.
const CONFIRMS = "✅";

const react = async ({
  given,
  author,
  post: id,
  emoji: asked,
  remove = false,
  isFromPage = false,
}: ReactInput): Promise<Reacted> => {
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
  if (author.who === "YOU" && !remove && Workstreams.isRoom(file.task)) await HelperWork.heardReaction(before, emoji);
  const posted = ChannelSync.refold(file.slug).posts.get(id);
  if (!posted) throw new Error(`post ${id} did not land in #${file.slug}`);
  const timer = `${file.slug}/${id}`;
  const answers = !before.answered && posted.answered;
  const decides =
    !!Emoji.verdictOf(emoji) && (before.reach.boss || HeldChanges.isHeld({ channel: file.slug, post: id }));
  if (author.who === "YOU" && !remove && (answers || decides)) {
    const slug = file.slug;
    const later = setTimeout(
      () =>
        void notify({ slug, id, isFromPage }).catch((error: unknown) => console.error(`[reaction] #${slug}`, error)),
      debounceMs(),
    );
    pending.set(timer, later.unref());
  }
  if (author.who === "YOU" && remove && before.answered && !posted.answered) clearTimeout(pending.get(timer));
  if (isFromPage && author.who === "YOU" && !remove && emoji === CONFIRMS && before.finished && before.by !== author.by)
    void ChannelOffline.confirm({ given: file.slug, author, key: before.by }).catch((error: unknown) =>
      ChannelOffline.refuse(before.by, errorText(error)),
    );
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
  const isInside = who === "YOU" || who === "UNSEATED" || who === "EA" || members.some((one) => one.key === by);
  const read = isInside ? memberRead(synced, input) : { lines: outsideRead(synced, input), reactions: [] };
  const removed = Members.removedOf(folded, sessions);
  return { slug: file.slug, title: file.title, archived: folded.archived, members, removed, ...read };
};

const memberOf = (key: string): string[] =>
  ChannelSync.rooms().filter((slug) => ChannelSync.refold(slug).joined.has(key));

const moved = ({ from, to, kind, by = "YOU" }: MoveInput): void => {
  for (const slug of memberOf(from)) {
    ChannelStore.append(slug, kind === "branch" || kind === "move" ? { kind, from, to } : { kind, from, to, by });
    ChannelSync.changed(slug);
  }
};

export const Channels = {
  confirm: ChannelOffline.confirm,
  invite: Guests.invite,
  keyOf: Guests.keyOf,
  kill: Crew.kill,
  memberOf,
  moved,
  post,
  react,
  read,
  resume: Crew.resume,
  summary: ChannelRaised.summary,
  take,
  uninvite: Guests.uninvite,
};
