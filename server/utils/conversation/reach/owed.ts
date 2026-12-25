import { SidecarConfig } from "../../../../lib/config.ts";
import type { OwedAnswer, OwedWords } from "../../../../shared/types/conversation/sent.ts";
import { ChannelNote } from "../../../../shared/utils/channel/note.ts";
import { ChannelStore } from "../../channel/store.ts";
import { HelperStore } from "../../helper/store.ts";
import { TicketComments } from "../../ticket/comments.ts";
import { Reactions } from "../turn/reactions.ts";

interface Place {
  command: string;
  slug: string;
  verb: string;
}

interface Spoke {
  at: number;
  key: string;
  slug: string;
}

const ANSWER = /^sidecar task (\S+) (post|comment) /;

const isSince = (said: string, at: number): boolean => Date.parse(said) >= at;

const SPOKE_IN: Partial<Record<string, (spoke: Spoke) => boolean>> = {
  comment: ({ at, key, slug }) => TicketComments.read(slug).some((one) => one.key === key && isSince(one.at, at)),
  post: ({ at, key, slug }) =>
    ChannelStore.read(slug).some(
      (one) => (one.kind === "post" || one.kind === "react") && one.by === key && isSince(one.at, at),
    ),
};

const placeOf = (note: string): Place | undefined => {
  const command = ChannelNote.parse(note).hints[0]?.command ?? "";
  const [, slug, verb] = ANSWER.exec(command) ?? [];
  return slug && verb ? { command, slug, verb } : undefined;
};

// A little Chief of Staff's emoji goes to its thread, where its words go too.
const hasReacted = (key: string, since: number): boolean => {
  const helper = HelperStore.byKey(key);
  if (helper) return !!SPOKE_IN.post?.({ at: since, key, slug: helper.room });
  return Object.values(Reactions.all(key)).some((list) => list.some(({ at, by }) => by === "agent" && at >= since));
};

const askThere = ({ command, slug, verb }: Place): string => {
  const isPost = verb === "post";
  const where = isPost ? `in #${slug}` : `on the ticket ${slug}`;
  const react = isPost ? `, or react to their post with \`sidecar task ${slug} react <id> <emoji>\`` : "";
  return `${SidecarConfig.userAtStart()} wrote to you ${where} and has had no answer there. Before you end this turn, answer with \`${command}\`${react}.`;
};

const askHere = (): string =>
  `${SidecarConfig.userAtStart()} wrote to you and has had no message and no reaction since, and what you write outside the \`message\` tool never reaches them. Before you end this turn, send one with it: your answer, or an emoji in \`react\` alone where that says it all.`;

const askOf = (key: string, { at, note }: OwedWords): string | undefined => {
  const place = note ? placeOf(note) : undefined;
  if (place) return SPOKE_IN[place.verb]?.({ at, key, slug: place.slug }) ? undefined : askThere(place);
  return hasReacted(key, at) ? undefined : askHere();
};

/** What an agent still owes the user of all they wrote it, apart from the messages its own mod saw go out. */
const of = (key: string, words: OwedWords[]): OwedAnswer => {
  const asks = new Set(words.flatMap((one) => askOf(key, one) ?? []));
  return asks.size ? { ask: [...asks].join("\n\n") } : {};
};

export const Owed = { of };
