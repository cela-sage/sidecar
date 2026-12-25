import { SidecarConfig } from "../../../../lib/config.ts";
import type { OwedAnswer, OwedWords } from "../../../../shared/types/conversation/sent.ts";
import { ChannelNote, type NotePlace } from "../../../../shared/utils/channel/note.ts";
import { ChannelTool } from "../../../../shared/utils/channel/tool.ts";
import { QuoteReactions } from "../../../../shared/utils/quote/index.ts";
import { ChannelStore } from "../../channel/store.ts";
import { HelperStore } from "../../helper/store.ts";
import { TicketComments } from "../../ticket/comments.ts";
import { Reactions } from "../turn/reactions.ts";

interface Place extends NotePlace {
  command: string;
}

interface Spoke {
  at: number;
  key: string;
  slug: string;
}

const isSince = (said: string, at: number): boolean => Date.parse(said) >= at;

const SPOKE_IN: Record<NotePlace["kind"], (spoke: Spoke) => boolean> = {
  ticket: ({ at, key, slug }) => TicketComments.read(slug).some((one) => one.key === key && isSince(one.at, at)),
  channel: ({ at, key, slug }) =>
    ChannelStore.read(slug).some(
      (one) => (one.kind === "post" || one.kind === "react") && one.by === key && isSince(one.at, at),
    ),
};

const placeOf = (note: string): Place | undefined => {
  const [answer] = ChannelNote.parse(note).hints;
  const place = answer && ChannelNote.placeOf(answer);
  return place && { ...place, command: answer.command };
};

// A little Chief of Staff's emoji goes to its thread, where its words go too.
const hasReacted = (key: string, since: number): boolean => {
  const helper = HelperStore.byKey(key);
  if (helper) return SPOKE_IN.channel({ at: since, key, slug: helper.room });
  return Object.values(Reactions.all(key)).some((list) => list.some(({ at, by }) => by === "agent" && at >= since));
};

const ANSWER_IN: Record<NotePlace["kind"], (place: Place) => { where: string; how: string }> = {
  ticket: ({ command, slug }) => ({ where: `on the ticket ${slug}`, how: `with \`${command}\`` }),
  channel: ({ command, slug }) => ({
    where: `in #${slug}`,
    how: `with the \`${ChannelTool.POST.NAME}\` tool, \`${command}\`, or with an emoji in its \`react\``,
  }),
};

const askThere = (place: Place): string => {
  const { where, how } = ANSWER_IN[place.kind](place);
  return `${SidecarConfig.userAtStart()} wrote to you ${where} and has had no answer there. Before you end this turn, answer ${how}.`;
};

const askHere = (): string =>
  `${SidecarConfig.userAtStart()} wrote to you and has had no message and no reaction since, and what you write outside the \`message\` tool never reaches them. Before you end this turn, send one with it: your answer, or an emoji in \`react\` alone where that says it all.`;

// Whether a reaction gets anything back is its agent's choice.
const askOf = (key: string, { at, isNote, text }: OwedWords): string | undefined => {
  if (!isNote && QuoteReactions.isAlone(text)) return undefined;
  const place = isNote ? placeOf(text) : undefined;
  if (place) return SPOKE_IN[place.kind]({ at, key, slug: place.slug }) ? undefined : askThere(place);
  return hasReacted(key, at) ? undefined : askHere();
};

/** What an agent still owes the user of all they wrote it, apart from the messages its own mod saw go out. */
const of = (key: string, words: OwedWords[]): OwedAnswer => {
  const asks = new Set(words.flatMap((one) => askOf(key, one) ?? []));
  return asks.size ? { ask: [...asks].join("\n\n") } : {};
};

export const Owed = { of };
