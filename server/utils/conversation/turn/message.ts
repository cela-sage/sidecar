import { statSync } from "node:fs";
import { isAbsolute } from "node:path";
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
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { ChannelStore } from "../../channel/store.ts";
import { HelperStore } from "../../helper/store.ts";
import { HelperThread } from "../../helper/thread.ts";
import { DomainLooks } from "../../look/domain.ts";
import { LookPicks } from "../../look/picks.ts";
import { MessageLog } from "../../log/index.ts";
import { ChatAsked } from "../../notice/asked.ts";
import { ProjectChange } from "../../project/change.ts";
import { Seating } from "../../team/seating.ts";
import { TaskCaller } from "../../workstream/caller.ts";
import { TaskFiles } from "../../workstream/file.ts";
import { TaskNotes } from "../../workstream/notes.ts";
import { liveSessions } from "../list/index.ts";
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
}

const isNamed = (given: string, names: (string | undefined)[]): boolean =>
  names.some((name) => name?.toLowerCase() === given.toLowerCase());

const missingFile = (path: string): string | undefined => {
  if (!isAbsolute(path)) return `Give the full path of ${path}.`;
  if (Sidecar.isPrivate(path)) return `${path} is Sidecar's own and stays out of a chat.`;
  return statSync(path, { throwIfNoEntry: false })?.isFile() ? undefined : `There is no file at ${path}.`;
};

const missingThread = (channel: string, post: string): string | undefined => {
  if (ChannelStore.read(channel).some((one) => one.kind === "post" && one.id === post)) return undefined;
  return `#${channel} has no post ${post}: your \`${ChannelTool.READ.NAME}\` tool lists them.`;
};

const missingTicket = (id: string): string | undefined => {
  const tickets = TaskFiles.all().filter(({ task }) => Workstreams.isTicket(task));
  return tickets.some(({ slug, task }) => isNamed(id, [slug, task.id, ...(task.was ?? [])]))
    ? undefined
    : `There is no ticket ${id}.`;
};

const missingAgent = (key: string): string | undefined =>
  liveSessions({ scope: "live" }).some((one) => isNamed(key, [one.key, one.agent?.name]))
    ? undefined
    : `There is no agent ${key}.`;

const refusalOf = (look: () => unknown): string | undefined => {
  try {
    look();
    return undefined;
  } catch (error) {
    if (error instanceof Refusal) return `${upperFirst(error.message)}.`;
    throw error;
  }
};

const missingLook = (key: string, look: () => unknown): string | undefined =>
  Seating.of(key)?.role === "PL"
    ? refusalOf(look)
    : "Only a Project Lead shows a domain's colors and faces to pick from.";

const missing = (one: MessageAttachment, key: string): string | undefined => {
  if (one.kind === "file") return missingFile(one.path);
  if (one.kind === "thread") return missingThread(one.channel, one.post);
  if (one.kind === "ticket") return missingTicket(one.id);
  if (one.kind === "colors") return missingLook(key, () => DomainLooks.colors(one.domain));
  if (one.kind === "project-color") return refusalOf(() => ProjectChange.asked(key, one.project));
  if (one.kind === "faces") return missingLook(key, () => LookPicks.of({ key: one.agent }));
  return one.kind === "agent" ? missingAgent(one.key) : undefined;
};

const wrongIn = ({ text, attach, key, react }: Landing): string[] => {
  if (!text && !attach.length && !react.length) return ["It holds no text, nothing attached and no reaction."];
  return [
    ...attach.flatMap((given, at) => {
      const read = MessageAttachment.safeParse(given);
      if (read.success) return missing(read.data, key) ?? [];
      return `Attachment ${at + 1} does not read: ${read.error.issues[0]?.message ?? "its shape is unknown"}.`;
    }),
    ...react.filter((one) => !Emoji.parse(one)).map((one) => `${one} is not an emoji.`),
  ];
};

// Chief of Staff and a Project Lead write unasked only what the user has to hear, so their words ring the Mac as an answer does.
const ringFor = (key: string): void => {
  const role = Seating.of(key)?.role;
  if ((role === "EA" || role === "PL") && !ChatAsked.at(key)) ChatAsked.put(key, Date.now() - WRITTEN_MS);
};

/** An agent's words stay in its transcript, and a little one's go to its thread, since that is what outlives it. */
const land = async ({ key, text, attach, react }: Landing): Promise<void> => {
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
};

/** Takes what an agent sends the user, whole or not at all, since half a message says something else. */
const take = async (key: string, raw: unknown): Promise<MessageTaken> => {
  const read = Sent.safeParse(raw);
  if (!read.success) return { refused: z.prettifyError(read.error) };
  const sent = { ...read.data, text: AgentMessages.textOf(read.data) };
  const wrong = wrongIn({ key, ...sent });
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
