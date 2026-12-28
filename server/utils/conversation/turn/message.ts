import { statSync } from "node:fs";
import { isAbsolute } from "node:path";
import type { Node } from "comark";
import { upperFirst } from "es-toolkit";
import z from "zod";
import { Refusal } from "../../../../lib/refusal.ts";
import { Sidecar } from "../../../../lib/sidecar/paths.ts";
import {
  MessageAsk,
  MessageAttachment,
  type MessageTaken,
} from "../../../../shared/types/conversation/turn/message.ts";
import { ChannelTool } from "../../../../shared/utils/channel/tool.ts";
import { AgentMessages } from "../../../../shared/utils/conversation/message/call.ts";
import { Emoji } from "../../../../shared/utils/emoji.ts";
import { SameAsks } from "../../asks/same.ts";
import { ChannelStore } from "../../channel/store.ts";
import { HelperStore } from "../../helper/store.ts";
import { HelperThread } from "../../helper/thread.ts";
import { DomainLooks } from "../../look/domain.ts";
import { LookPicks } from "../../look/picks.ts";
import { MessageLog } from "../../log/index.ts";
import { PressParts } from "../../markdown/parts.ts";
import { ChatAsked } from "../../notice/asked.ts";
import { ProjectChange } from "../../project/change.ts";
import { PressAuthors } from "../../press/author.ts";
import { Replies } from "../../press/source.ts";
import { Seating } from "../../team/seating.ts";
import { Followed, Waits } from "../../wait/index.ts";
import { TaskCaller } from "../../workstream/caller.ts";
import { TaskNotes } from "../../workstream/notes.ts";
import { Owed } from "../reach/owed.ts";
import { Reactions } from "./reactions.ts";

// A message is dated as the agent starts to write it, a moment before it gets here.
const WRITTEN_MS = 60_000;

const Sent = z.object({
  text: z.string().trim().default(""),
  ask: MessageAsk.optional(),
  attach: z.array(z.unknown()).default([]),
  react: z.array(z.string()).default([]),
});
type Sent = z.infer<typeof Sent>;

interface Landing extends Sent {
  key: string;
  nodes: Node[];
}

const missingFile = (path: string): string | undefined => {
  if (!isAbsolute(path)) return `Give the full path of ${path}.`;
  if (Sidecar.isPrivate(path)) return `${path} is Sidecar's own and stays out of a chat.`;
  return statSync(path, { throwIfNoEntry: false })?.isFile() ? undefined : `There is no file at ${path}.`;
};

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
  if (one.kind === "thread") return missingThread(one.channel, one.post);
  if (one.kind === "ticket") return missingTicket(one.id);
  if (one.kind === "colors") return missingLook(key, () => DomainLooks.colors(one.domain));
  if (one.kind === "project-color") return refusalOf(() => ProjectChange.asked(key, one.project));
  if (one.kind === "faces") return missingLook(key, () => LookPicks.of({ key: one.agent }));
  return one.kind === "agent" ? missingAgent(one.key) : undefined;
};

const wrongWaits = async (nodes: Node[]): Promise<string[]> => {
  const wrong = await Promise.all(PressParts.waitsOf(nodes).map((one) => refusalOf(() => Waits.open(one))));
  return wrong.flatMap((one) => one ?? []);
};

const wrongIn = async ({ text, ask, attach, key, nodes, react }: Landing): Promise<string[]> => {
  if (!text && !attach.length && !react.length) return ["It holds no text, nothing attached and no reaction."];
  const read = attach.map((given, at) => {
    const { data, error } = MessageAttachment.safeParse(given);
    if (data) return missing(data, key);
    return `Attachment ${at + 1} does not read: ${error?.issues[0]?.message ?? "its shape is unknown"}.`;
  });
  const isAsking = ask ? !ask.id : PressParts.isAsking(nodes);
  const again = isAsking ? await refusalOf(() => SameAsks.refuseAgain(text)) : undefined;
  return [
    ...(again ? [again] : []),
    ...PressParts.wrongIn({ isKnown: (of) => !!Followed.ticketOf(of) || !!Followed.agentOf(of), nodes, text }),
    ...(await wrongWaits(nodes)),
    ...(await Promise.all(read)).flatMap((one) => one ?? []),
    ...react.filter((one) => !Emoji.parse(one)).map((one) => `${one} is not an emoji.`),
  ];
};

const ringFor = (key: string): void => {
  const role = Seating.of(key)?.role;
  if (role === "EA" || role === "PL") ChatAsked.first(key, Date.now() - WRITTEN_MS);
};

const land = async ({ key, text, attach, nodes, react }: Landing): Promise<void> => {
  const helper = HelperStore.byKey(key);
  for (const emoji of react) {
    if (helper) HelperThread.react({ helper, key, emoji: Emoji.parse(emoji) ?? emoji });
    else Reactions.answer({ key, emoji });
  }
  const attached = z.array(MessageAttachment).parse(attach);
  if (helper && (text || attach.length)) await HelperThread.text({ helper, key, text, attached });
  for (const one of attached) if (one.kind === "faces") LookPicks.offer(one.agent);
  if (text || attach.length) ringFor(key);
  if (text) TaskNotes.heard({ caller: TaskCaller.of(key), kind: "turn", text });
  if (text || attach.length) Owed.settle(key);
  for (const waited of PressParts.waitsOf(nodes)) await Waits.begin({ key, ...waited });
};

/** Takes what an agent sends the user, whole or not at all, since half a message says something else. */
const take = async (key: string, raw: unknown): Promise<MessageTaken> => {
  const read = Sent.safeParse(raw);
  if (!read.success) return { refused: z.prettifyError(read.error) };
  const text = AgentMessages.textOf(read.data);
  const nodes = await Replies.checkedOf(text, PressAuthors.of(key));
  const sent = { ...read.data, nodes, text };
  const wrong = await wrongIn({ key, ...sent });
  if (wrong.length) return { refused: wrong.join(" ") };
  try {
    await land({ key, ...sent });
    MessageLog.answered(key);
  } catch (error) {
    if (error instanceof Refusal) return { refused: error.message };
    throw error;
  }
  return {};
};

export const SentMessages = { take };
