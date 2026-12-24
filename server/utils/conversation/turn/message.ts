import { statSync } from "node:fs";
import { isAbsolute } from "node:path";
import z from "zod";
import { Refusal } from "../../../../lib/refusal.ts";
import { Sidecar } from "../../../../lib/sidecar/paths.ts";
import { MessageAttachment, type MessageTaken } from "../../../../shared/types/conversation/turn/message.ts";
import { Emoji } from "../../../../shared/utils/emoji.ts";
import { Workstreams } from "../../../../shared/utils/workstream/name.ts";
import { ChannelStore } from "../../channel/store.ts";
import { TaskCaller } from "../../workstream/caller.ts";
import { TaskFiles } from "../../workstream/file.ts";
import { TaskLane } from "../../workstream/lane.ts";
import { liveSessions } from "../list/index.ts";
import { Reactions } from "./reactions.ts";

const Sent = z.object({
  text: z.string().trim().default(""),
  attach: z.array(z.unknown()).default([]),
  react: z.array(z.string()).default([]),
});
type Sent = z.infer<typeof Sent>;

const isNamed = (given: string, names: (string | undefined)[]): boolean =>
  names.some((name) => name?.toLowerCase() === given.toLowerCase());

const missingFile = (path: string): string | undefined => {
  if (!isAbsolute(path)) return `Give the full path of ${path}.`;
  if (Sidecar.isPrivate(path)) return `${path} is Sidecar's own and stays out of a chat.`;
  return statSync(path, { throwIfNoEntry: false })?.isFile() ? undefined : `There is no file at ${path}.`;
};

const missingThread = (channel: string, post: string): string | undefined => {
  if (ChannelStore.read(channel).some((one) => one.kind === "post" && one.id === post)) return undefined;
  return `#${channel} has no post ${post}: \`sidecar task ${channel} channel\` lists them.`;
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

const missing = (one: MessageAttachment): string | undefined => {
  if (one.kind === "file") return missingFile(one.path);
  if (one.kind === "thread") return missingThread(one.channel, one.post);
  if (one.kind === "ticket") return missingTicket(one.id);
  return one.kind === "agent" ? missingAgent(one.key) : undefined;
};

const wrongIn = ({ text, attach, react }: Sent): string[] => {
  if (!text && !attach.length && !react.length) return ["It holds no text, nothing attached and no reaction."];
  return [
    ...attach.flatMap((given, at) => {
      const read = MessageAttachment.safeParse(given);
      if (read.success) return missing(read.data) ?? [];
      return `Attachment ${at + 1} does not read: ${read.error.issues[0]?.message ?? "its shape is unknown"}.`;
    }),
    ...react.filter((one) => !Emoji.parse(one)).map((one) => `${one} is not an emoji.`),
  ];
};

/** Takes what an agent sends the user, whole or not at all, since half a message says something else. */
const take = (key: string, raw: unknown): MessageTaken => {
  const read = Sent.safeParse(raw);
  if (!read.success) return { refused: z.prettifyError(read.error) };
  const sent = read.data;
  const wrong = wrongIn(sent);
  if (wrong.length) return { refused: wrong.join(" ") };
  try {
    for (const emoji of sent.react) Reactions.answer({ key, emoji });
    if (sent.text) TaskLane.heard({ caller: TaskCaller.of(key), kind: "turn", text: sent.text });
  } catch (error) {
    if (error instanceof Refusal) return { refused: error.message };
    throw error;
  }
  return {};
};

export const SentMessages = { take };
