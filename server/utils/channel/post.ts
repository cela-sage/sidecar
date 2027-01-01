import * as Events from "../../db/events.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { ChannelMember, ChannelPost } from "../../../shared/types/channel.ts";
import type { Delivery, LiveSession } from "../../../shared/types/conversation/status.ts";
import type { Answer } from "../../../shared/types/question.ts";
import { ChannelNote } from "../../../shared/utils/channel/note.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Handles } from "../../../shared/utils/handles.ts";
import { Notices } from "../../../shared/utils/notice.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { SameAsks } from "../asks/same.ts";
import { Asks } from "../asks/store.ts";
import { Faces } from "../conversation/list/avatar.ts";
import { Naps } from "../conversation/sleep/naps.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import type { Named } from "../conversation/reach/named.ts";
import { HelperWork } from "../helper/work.ts";
import { Domains } from "../project/domain.ts";
import { Projects } from "../project/index.ts";
import { TicketAnswers } from "../ticket/answers.ts";
import { TicketMentions } from "../ticket/mentions.ts";
import { TaskCaller } from "../workstream/caller.ts";
import type { Folded } from "./fold.ts";
import { Members } from "./members.ts";
import { Reach, type Author, type NoteKind, type Speaker } from "./reach.ts";
import { ChannelStore, type PostMentions } from "./store.ts";
import { ChannelSync, type Synced } from "./sync.ts";

export interface PostInput {
  given: string;
  author: Author;
  text: string;
  thread?: string;
  broadcast?: boolean;
  finished?: boolean;
  options?: Answer[];
  isFromPage?: boolean;
}

export interface WithdrawInput {
  given: string;
  author: Author;
  post: string;
}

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
      .filter((one) => one.reach.user && !one.answered)
      .map((one) => one.by),
  ),
];

interface SpeakerOptions {
  by: string;
  members: ChannelMember[];
  sessions: LiveSession[];
}

const speakerOf = ({ by, members, sessions }: SpeakerOptions): Speaker => {
  const name = (members.find((one) => one.key === by)?.agent ?? sessions.find((one) => one.key === by)?.agent)?.name;
  return { by, ...filled({ name }) };
};

interface Place extends Synced {
  members: ChannelMember[];
  root?: ChannelPost;
}

const aimed = ({ file, folded, sessions, members, root }: Place, { author, text }: PostInput): PostMentions => {
  const known = new Set(sessions.map((one) => one.key));
  return Reach.aim({
    slug: file.slug,
    author,
    text,
    members,
    left: Members.removedOf(folded, sessions).map(({ key, agent }) => ({ key, name: agent?.name })),
    everyone: sessions.flatMap(({ key, seat, agent }) =>
      agent ? [{ key, name: agent.name, ...filled({ project: Projects.find(seat.project)?.token }) }] : [],
    ),
    removed: removedOf(sessions),
    thread: root ? inThread(folded, root.id) : [],
    isDomain: Workstreams.isDomain(file.task),
    archived: folded.archived,
    isConversation: (key) => known.has(key),
    isNapping: Naps.has,
    seatOf: (key) => Domains.seatOf(sessions.find((one) => one.key === key)?.seat),
  });
};

interface SentPost {
  place: Place;
  author: Author;
  saved: ChannelPost["id"];
  text: string;
  mentions: PostMentions;
  isFromPage: boolean;
}

const notesOf = ({ place: { folded, root }, author, mentions }: SentPost): Map<string, NoteKind> => {
  const answered = author.who === "YOU" && root ? raisedIn(folded, root.id) : [];
  return new Map<string, NoteKind>([
    ...mentions.keys.map((key): [string, NoteKind] => [key, "member"]),
    ...mentions.outside.map((key): [string, NoteKind] => [key, "outside"]),
    ...answered.map((key): [string, NoteKind] => [key, "answer"]),
  ]);
};

const isRepeat = (sent: Delivery): boolean => !sent.delivered && sent.reason === "dropped-as-repeat";

const notify = async (post: SentPost): Promise<void> => {
  const { place, author, saved, text, isFromPage } = post;
  const { file, sessions, members, root } = place;
  const asker = speakerOf({ by: author.by, members, sessions });
  const results = await Promise.all(
    [...notesOf(post)].map(async ([key, kind]) => {
      const note = Reach.note({
        kind,
        slug: file.slug,
        speaker: Reach.speakerOf(asker),
        ...(Reach.isPrivileged(author) ? {} : { handle: asker.name ?? author.by }),
        text,
        post: saved,
        thread: root?.id ?? saved,
      });
      const sent = await deliver({
        key,
        text: note,
        slug: file.slug,
        from: author.by === "YOU" ? undefined : author.by,
        isRelay: false,
        fromPlugin: isFromPage ? ChannelNote.HIS : ChannelNote.ORIGIN,
      });
      return { key, sent };
    }),
  );
  if (!results.length) return;
  const keysWhere = (is: (sent: Delivery) => boolean): string[] =>
    results.filter((one) => is(one.sent)).map((one) => one.key);
  const offline = new Set(sessions.filter((one) => one.presence === "offline").map((one) => one.key));
  ChannelStore.append(file.slug, {
    kind: "reach",
    post: saved,
    notified: keysWhere((sent) => sent.delivered),
    missed: keysWhere((sent) => !sent.delivered && !isRepeat(sent)),
    repeated: keysWhere(isRepeat),
    asleep: results.map((one) => one.key).filter((key) => offline.has(key)),
  });
};

const heardByTickets = ({ place, author, saved, text }: SentPost): void => {
  const { file, folded, root } = place;
  TicketMentions.record({
    text,
    caller: { who: author.who, ...filled({ from: TaskCaller.titleByKey(author.by) }) },
    where: { kind: "channel", slug: file.slug, post: saved },
    id: saved,
  });
  if (author.who !== "YOU" || !root) return;
  for (const raise of inThread(folded, root.id))
    TicketAnswers.reply({ channel: file.slug, raise, answer: text, id: saved });
};

export const post = async (input: PostInput): Promise<ChannelPost> => {
  const { given, author, thread, broadcast = false, finished = false, options = [], isFromPage = false } = input;
  const synced = ChannelSync.sync(given);
  const { file, folded, sessions } = synced;
  if (Workstreams.isRoom(file.task))
    return await HelperWork.hear({ room: file.slug, author, text: input.text, ...filled({ thread }) });
  if (broadcast && !thread)
    throw new Refusal("a reply goes to the channel too only from its thread, so name the thread", 2);
  if (finished && Reach.isPrivileged(author)) throw new Refusal("only an agent marks its own report as finished", 2);
  const root = thread ? rootOf(folded, thread) : undefined;
  const place: Place = { ...synced, members: Members.of(folded, sessions), ...filled({ root }) };
  const mentions = aimed(place, input);
  if (options.length && !mentions.user)
    throw new Refusal(`options are answers for the user to press, so the post needs @${Handles.USER}`, 2);
  const text = input.text.trim();
  if (mentions.user && author.who !== "YOU") SameAsks.refuseAgain(text);
  const { id: saved } = ChannelStore.append(file.slug, {
    kind: "post",
    by: author.by,
    text,
    ...filled({ thread: root?.id }),
    ...(options.length ? { options } : {}),
    ...(root && broadcast ? { broadcast } : {}),
    ...(finished ? { finished } : {}),
    mentions,
  });
  const sent: SentPost = { place, author, saved, text, mentions, isFromPage };
  heardByTickets(sent);
  await notify(sent);
  const after = ChannelSync.refold(file.slug);
  ChannelSync.changed(file.slug, after);
  if (mentions.user)
    Events.publish({
      topic: "channel.raised",
      data: { slug: file.slug, title: file.title, post: saved, from: author.by, text },
    });
  const posted = after.posts.get(saved);
  if (!posted) throw new Error(`post ${saved} did not land in #${file.slug}`);
  return posted;
};

/** Takes an agent's own raise back, and says whether it still waited on the user. */
export const withdraw = ({ given, author, post: id }: WithdrawInput): boolean => {
  const { file, folded } = ChannelSync.sync(given);
  const post = folded.posts.get(id);
  if (!post) throw new Refusal(`no post ${id} in #${file.slug}`, 2);
  if (post.by !== author.by) throw new Refusal(`post ${id} is not yours, so its own author withdraws it`, 2);
  if (!post.reach.user) throw new Refusal(`post ${id} asks the user nothing, so there is nothing to withdraw`, 2);
  if (post.answered || post.withdrawn) return false;
  const { at } = ChannelStore.append(file.slug, { kind: "withdraw", post: id, by: author.by });
  Asks.close({ id: Notices.raiseId(id), state: "void", outcome: { how: "withdrawn", at, by: author.by } });
  ChannelSync.changed(file.slug);
  return true;
};
