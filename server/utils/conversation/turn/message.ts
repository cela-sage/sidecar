import { statSync } from "node:fs";
import { isAbsolute } from "node:path";
import type { Node } from "comark";
import { upperFirst } from "es-toolkit";
import z from "zod";
import { Refusal } from "../../../../lib/refusal.ts";
import { Sidecar } from "../../../../lib/sidecar/paths.ts";
import {
  CardId,
  MessageAsk,
  MessageAttachment,
  type MessageTaken,
} from "../../../../shared/types/conversation/turn/message.ts";
import { ChannelTool } from "../../../../shared/utils/channel/tool.ts";
import { AgentMessages } from "../../../../shared/utils/conversation/message/call.ts";
import { MessageRoom } from "../../../../shared/utils/conversation/message/room.ts";
import { Emoji } from "../../../../shared/utils/emoji.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { shorten } from "../../../../shared/utils/text.ts";
import { TicketCards } from "../../../../shared/utils/ticket/card.ts";
import { TaskTool } from "../../../../shared/utils/tool/index.ts";
import { SameAsks } from "../../asks/same.ts";
import { ChannelStore } from "../../channel/store.ts";
import { QuoteBook, QuoteCheck, type CodeQuote } from "../../code/quote/index.ts";
import { HelperStore } from "../../helper/store.ts";
import { HelperThread } from "../../helper/thread.ts";
import { DomainLooks } from "../../look/domain.ts";
import { LookPicks } from "../../look/picks.ts";
import { MessageLog } from "../../log/index.ts";
import { PressParts } from "../../markdown/parts.ts";
import { ChatAsked } from "../../notice/asked.ts";
import { ProjectChange } from "../../project/change.ts";
import { PressAuthors } from "../../press/author.ts";
import { PressClose, type PressWithdrawn } from "../../press/close.ts";
import { Replies } from "../../press/source.ts";
import { Coming, Routines } from "../../routine/index.ts";
import { Seating } from "../../team/seating.ts";
import { Followed, Waits } from "../../wait/index.ts";
import { TicketTasks } from "../../ticket/card/tasks.ts";
import { TaskCaller } from "../../workstream/caller.ts";
import { TaskFiles } from "../../workstream/file.ts";
import { TaskNotes } from "../../workstream/notes.ts";
import { Latest } from "../list/latest.ts";
import { Owed } from "../reach/owed.ts";
import { Reactions } from "./reactions.ts";

// A message is dated as the agent starts to write it, a moment before it gets here.
const WRITTEN_MS = 60_000;
// What stood longer has scrolled away, and naming it with every message would cost more than it helps.
const NAMED_MS = 24 * 3_600_000;
const ASKS_CHARS = 80;

const Sent = z.object({
  text: z.string().trim().default(""),
  ask: MessageAsk.optional(),
  attach: z.array(z.unknown()).default([]),
  react: z.array(z.string()).default([]),
  withdraw: z.array(CardId).default([]),
  ref: z.string().optional(),
  step: z.number().optional(),
});
type Sent = z.infer<typeof Sent>;

interface Landing extends Sent {
  key: string;
  nodes: Node[];
}

interface AskedNow extends PressWithdrawn {
  key: string;
  id?: string;
  isSaying: boolean;
}

const missingFile = (path: string): string | undefined => {
  if (!isAbsolute(path)) return `Give the full path of ${path}.`;
  if (Sidecar.isPrivate(path)) return `${path} is Sidecar's own and stays out of a chat.`;
  return statSync(path, { throwIfNoEntry: false })?.isFile() ? undefined : `There is no file at ${path}.`;
};

const missingCode = ({ code, path }: CodeQuote): string | undefined =>
  missingFile(path) ?? QuoteCheck.wrongIn({ code, path });

const missingThread = (channel: string, post: string): string | undefined => {
  if (ChannelStore.read(channel).some((one) => one.kind === "post" && one.id === post)) return undefined;
  return `#${channel} has no post ${post}: your \`${ChannelTool.READ.NAME}\` tool lists them.`;
};

const missingTicket = (id: string): string | undefined =>
  Followed.ticketOf(id) ? undefined : `There is no ticket ${id}.`;

const missingAgent = (key: string): string | undefined =>
  Followed.agentOf(key) ? undefined : `There is no agent ${key}.`;

const refusalOf = async (look: () => unknown): Promise<string | undefined> => {
  try {
    await look();
    return undefined;
  } catch (error) {
    if (error instanceof Refusal) return `${upperFirst(error.message)}.`;
    throw error;
  }
};

const missingLook = async (key: string, look: () => unknown): Promise<string | undefined> =>
  Seating.of(key)?.role === "PL"
    ? refusalOf(look)
    : "Only a Project Lead shows a domain's colors and faces to pick from.";

const missing = async (one: MessageAttachment, key: string): Promise<string | undefined> => {
  if (one.kind === "file") return missingFile(one.path);
  if (one.kind === "code") return missingCode(one);
  if (one.kind === "thread") return missingThread(one.channel, one.post);
  if (one.kind === "ticket") return missingTicket(one.id);
  if (one.kind === "colors") return missingLook(key, () => DomainLooks.colors(one.domain));
  if (one.kind === "project-color") return refusalOf(() => ProjectChange.asked(key, one.project));
  if (one.kind === "coming") return refusalOf(() => Coming.demand(key, one.ids));
  if (one.kind === "faces") return missingLook(key, () => LookPicks.of({ key: one.agent }));
  return one.kind === "agent" ? missingAgent(one.key) : undefined;
};

const wrongWaits = async (nodes: Node[]): Promise<string[]> => {
  const wrong = await Promise.all(PressParts.waitsOf(nodes).map((one) => refusalOf(() => Waits.open(one))));
  return wrong.flatMap((one) => one ?? []);
};

/** The ticket an agent works on, whose card holds its question so that the chat holds only what was said. */
const cardFor = (key: string): string | undefined => {
  const seat = Seating.of(key);
  if (!seat || !TaskTool.acts.escalate.seats.some((one) => one === seat.role)) return undefined;
  return TicketCards.of({ agent: { key, seat }, cards: TicketTasks.all(), files: TaskFiles.all() })?.slug;
};

const wrongPlace = (key: string): string[] => {
  const slug = cardFor(key);
  return slug
    ? [
        `You work on ${slug}, so a question stands on its card, where you can change it or take it back: ask it with \`escalate\` of your \`task\` tool, with the answers in \`options\`, and leave it out of the chat.`,
      ]
    : [];
};

const isSaying = ({ attach, react, text }: Pick<Landing, "attach" | "react" | "text">): boolean =>
  !!text || !!attach.length || !!react.length;

const wrongIn = async (landing: Landing): Promise<string[]> => {
  const { text, ask, attach, key, nodes, react, withdraw } = landing;
  if (!isSaying(landing) && !withdraw.length) return ["It holds no text, nothing attached and no reaction."];
  const read = attach.map((given, at) => {
    const { data, error } = MessageAttachment.safeParse(given);
    if (data) return missing(data, key);
    return `Attachment ${at + 1} does not read: ${error?.issues[0]?.message ?? "its shape is unknown"}.`;
  });
  const isAsking = ask ? !ask.id : PressParts.isAsking(nodes);
  const unknown = await PressClose.unknown({ conversation: key, ids: [...withdraw, ...(ask?.link ?? [])] });
  const again = isAsking ? await refusalOf(() => SameAsks.refuseAgain(text)) : undefined;
  return [
    ...(ask && !ask.id ? wrongPlace(key) : []),
    ...(again ? [again] : []),
    ...PressParts.wrongIn({ isKnown: (of) => !!Followed.ticketOf(of) || !!Followed.agentOf(of), nodes, text }),
    ...(await wrongWaits(nodes)),
    ...unknown.map((id) => `Nothing you asked here has the id ${id}.`),
    ...(await Promise.all(read)).flatMap((one) => one ?? []),
    ...react.filter((one) => !Emoji.parse(one)).map((one) => `${one} is not an emoji.`),
  ];
};

const ringFor = (key: string): void => {
  const role = Seating.of(key)?.role;
  if (role === "EA" || role === "PL") ChatAsked.first(key, Date.now() - WRITTEN_MS);
};

const land = async ({ key, text, attach, nodes, react, ref }: Landing): Promise<void> => {
  const helper = HelperStore.byKey(key);
  for (const emoji of react) {
    if (helper) HelperThread.react({ helper, key, emoji: Emoji.parse(emoji) ?? emoji });
    else Reactions.answer({ key, emoji });
  }
  const attached = z.array(MessageAttachment).parse(attach);
  if (helper && (text || attach.length)) await HelperThread.text({ helper, key, text, attached });
  for (const one of attached) if (one.kind === "faces") LookPicks.offer(one.agent);
  const pieces = attached.filter((one) => one.kind === "code");
  if (text && pieces.length) await QuoteBook.keep({ by: key, pieces, text, ...filled({ turn: ref }) });
  if (text || attach.length) ringFor(key);
  if (text || attach.length) Routines.heard(key, Latest.sentOf({ attached, text }));
  if (text) TaskNotes.heard({ caller: TaskCaller.of(key), kind: "turn", text });
  if (text || attach.length) Owed.settle(key);
  for (const waited of PressParts.waitsOf(nodes)) await Waits.begin({ key, ...waited });
};

/** What an agent hears of its own questions once a message went, so none outlives what it asks. */
const toldOf = async ({ gone, id, isSaying: hasWords, key, settled }: AskedNow): Promise<string> => {
  const since = new Date(Date.now() - NAMED_MS).toISOString();
  const left = (await PressClose.open(key)).flatMap(({ asks, at, id: one }) =>
    asks && one !== id && at > since ? [`${one} "${shorten(asks, ASKS_CHARS)}"`] : [],
  );
  return [
    ...(hasWords ? ["Sent."] : []),
    ...(gone.length ? [`Withdrew ${gone.join(", ")}.`] : []),
    ...(settled.length ? [`${settled.join(", ")} waited on nothing anymore.`] : []),
    ...(id ? [`Your question is ${id}: \`ask\` with that id changes it, \`withdraw\` takes it back.`] : []),
    ...(left.length
      ? [
          `Still open here: ${left.join(", ")}. Change or withdraw what no longer holds, and \`link\` those that one answer settles.`,
        ]
      : []),
  ].join(" ");
};

const sentBack = new Map<string, number | undefined>();

const isBesideSentBack = ({ key, step }: Pick<Landing, "key" | "step">): boolean =>
  !!step && sentBack.get(key) === step;

// Once for each text, so what really needs the room gets through, and a text written with it never lands first.
const tooLong = ({ key, react, step, text }: Pick<Landing, "key" | "react" | "step" | "text">): string[] => {
  if (!text) return [];
  if (isBesideSentBack({ key, step })) return [MessageRoom.waitingOf({ text, isReacting: !!react.length })];
  const refusal = sentBack.has(key) ? undefined : MessageRoom.refusalOf({ text, isReacting: !!react.length });
  if (!refusal) return [];
  sentBack.set(key, step);
  return [refusal];
};

/** Takes what an agent sends the user, whole or not at all, since half a message says something else. */
const take = async (key: string, raw: unknown): Promise<MessageTaken> => {
  const read = Sent.safeParse(raw);
  if (!read.success) return { refused: z.prettifyError(read.error) };
  const { ask, ref } = read.data;
  const text = AgentMessages.textOf(read.data, ref);
  const nodes = await Replies.checkedOf(text, PressAuthors.of(key));
  const sent: Landing = { ...read.data, key, nodes, text };
  const wrong = [...tooLong(sent), ...(await wrongIn(sent))];
  if (wrong.length) return { refused: wrong.join(" ") };
  try {
    await land(sent);
    if (!isBesideSentBack(sent)) sentBack.delete(key);
    if (isSaying(sent)) MessageLog.answered(key);
  } catch (error) {
    if (error instanceof Refusal) return { refused: error.message };
    throw error;
  }
  const id = ask && (ask.id ?? AgentMessages.askIdOf(ref));
  const withdrawn = await PressClose.withdraw({ conversation: key, ids: sent.withdraw });
  return { told: await toldOf({ ...withdrawn, key, isSaying: isSaying(sent), ...filled({ id }) }) };
};

export const SentMessages = { take };
