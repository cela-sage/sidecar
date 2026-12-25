import { Env } from "../../../lib/env.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { errorText } from "../../../lib/text.ts";
import type { ChannelPost } from "../../../shared/types/channel.ts";
import { ChannelNote } from "../../../shared/utils/channel/note.ts";
import { Emoji } from "../../../shared/utils/emoji.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { clip } from "../../../shared/utils/text.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { HelperWork } from "../helper/work.ts";
import { HeldChanges } from "../tasks/held-changes.ts";
import { TicketAnswers } from "../ticket/answers.ts";
import { Members } from "./members.ts";
import { ChannelOffline } from "./offline.ts";
import { Reach, type Author } from "./reach.ts";
import { ChannelStore } from "./store.ts";
import { ChannelSync } from "./sync.ts";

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

const QUOTE_MAX = 140;
const pending = new Map<string, ReturnType<typeof setTimeout>>();

const emojiOf = (asked: string): string => {
  const emoji = Emoji.parse(asked);
  if (emoji) return emoji;
  const word = asked.trim();
  const what = /^:.+:$/.test(word) ? `no emoji ${word}` : `${word} is not an emoji`;
  throw new Refusal(`${what}, so give the character or a shortcode like :eyes:`, 2);
};

const quoted = (text: string): string => clip(Plain.of(text), QUOTE_MAX);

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

export const react = async ({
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
  if (remove ? !has : has) return { post: before, changed: false, ...filled({ first }) };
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
      Env.channel.reactionMs,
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
  return { post: settled, changed: true, ...filled({ first }) };
};
