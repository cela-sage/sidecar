import { statSync } from "node:fs";
import z from "zod";
import { SidecarConfig } from "../../../../lib/config.ts";
import { Json } from "../../../../lib/json.ts";
import type { OwedWords } from "../../../../shared/types/conversation/sent.ts";
import { ChannelNote, type NotePlace } from "../../../../shared/utils/channel/note.ts";
import { ChannelTool } from "../../../../shared/utils/channel/tool.ts";
import { MessageTool } from "../../../../shared/utils/conversation/message/tool.ts";
import { QuoteReactions } from "../../../../shared/utils/quote/index.ts";
import { TaskTool } from "../../../../shared/utils/tool/index.ts";
import { Documents } from "../../../db/documents.ts";
import { ChannelStore } from "../../channel/store.ts";
import { HelperStore } from "../../helper/store.ts";
import { TicketComments } from "../../ticket/comments.ts";
import { readBack, transcriptOf } from "../list/transcripts.ts";
import { Reactions } from "../turn/reactions.ts";

interface Place extends NotePlace {
  command: string;
}

export interface PlanAsked {
  missing?: string;
  againAt?: number;
}

interface Spoke {
  at: number;
  key: string;
  slug: string;
}

const KIND = "owed";
const Words = z.object({
  at: z.number(),
  text: z.string(),
  isNote: z.boolean(),
  isHandover: z.boolean().optional(),
  isRaised: z.boolean().optional(),
}) satisfies z.ZodType<OwedWords>;
const Held = z.object({ words: z.array(Words), asks: z.number() });
const ASKS_MAX = 3;
const TEXTED = Buffer.from(`"name":"${MessageTool.ID}"`);
const TEXTED_BYTES = 4 * 1024 * 1024;
const STARTED_AT = Date.now();
// A reaction says enough for a small change, and work past this asks for a line on what is going on.
const REACTED_MS = 60_000;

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

const hasReacted = (key: string, since: number): boolean => {
  const helper = HelperStore.byKey(key);
  if (helper) return SPOKE_IN.channel({ at: since, key, slug: helper.room });
  return Object.values(Reactions.all(key)).some((list) => list.some(({ at, by }) => by === "agent" && at >= since));
};

const ANSWER_IN: Record<NotePlace["kind"], (place: Place) => { where: string; how: string }> = {
  ticket: ({ command, slug }) => ({
    where: `on the ticket ${slug}`,
    how: `with the \`${TaskTool.name}\` tool, \`${command}\``,
  }),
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

const OPENING =
  "with the `message` tool, in one short line what you will look at or do, and leave out who takes the work, a cause or a result until you have looked";

const askPlan = (): string =>
  `This has not run yet. ${SidecarConfig.userAtStart()} wrote to you and has read no words from you since. First tell them, ${OPENING}, then run this again.`;

const askHandover = (): string =>
  `This has not run yet. You have words from another agent or from Sidecar, and ${SidecarConfig.user()} has read nothing from you on them. When they hand you work, first tell the user, ${OPENING}, then run this again. When they are an answer, a confirmation or news on work already under way, run this again and text nothing.`;

const askRaised = (): string =>
  `Sidecar told you of something ${SidecarConfig.userAtStart()} has to hear about, and they have had no message from you since. Before you end this turn, text them with the \`message\` tool.`;

const askOf = (key: string, { at, isNote, isRaised, text }: OwedWords): string | undefined => {
  if (isRaised) return askRaised();
  if (!isNote && QuoteReactions.isAlone(text)) return undefined;
  const place = isNote ? placeOf(text) : undefined;
  if (place) return SPOKE_IN[place.kind]({ at, key, slug: place.slug }) ? undefined : askThere(place);
  return hasReacted(key, at) ? undefined : askHere();
};

// A message sent while this server was down settled nothing here, so for words older than it the transcript says.
const hasTexted = (key: string, since: number): boolean => {
  const path = since < STARTED_AT ? transcriptOf(key)?.path : undefined;
  const size = path && statSync(path, { throwIfNoEntry: false })?.size;
  if (!path || !size) return false;
  let at = 0;
  const visit = (line: Buffer): boolean => {
    at = Json.at(Json.recordOf(line.toString("utf8"))?.timestamp) ?? 0;
    return true;
  };
  readBack({ path, from: Math.max(0, size - TEXTED_BYTES), to: size, mark: TEXTED, visit });
  return at >= since;
};

const heldOf = (key: string): z.infer<typeof Held> =>
  Documents.get({ kind: KIND, key, schema: Held }) ?? { words: [], asks: 0 };

const owe = (key: string, said: OwedWords): void =>
  Documents.put({ kind: KIND, key, value: { words: [...heldOf(key).words, said], asks: 0 } });

const settle = (key: string): void => void Documents.drop(KIND, key);

const ended = (key: string, at: number): void => {
  const words = heldOf(key).words.filter((one) => one.at > at);
  if (words.length) Documents.put({ kind: KIND, key, value: { words, asks: 0 } });
  else settle(key);
};

const ask = (key: string): string | undefined => {
  const { words: held, asks } = heldOf(key);
  const words = held.filter(({ isHandover }) => !isHandover);
  if (!words[0] || asks >= ASKS_MAX || hasTexted(key, words[0].at)) return undefined;
  const all = new Set(words.flatMap((one) => askOf(key, one) ?? []));
  if (!all.size) return undefined;
  Documents.put({ kind: KIND, key, value: { words: held, asks: asks + 1 } });
  return [...all].join("\n\n");
};

const plan = (key: string): PlanAsked => {
  const waited = heldOf(key).words.filter(
    ({ isNote, isRaised, text }) => !isNote && !isRaised && !QuoteReactions.isAlone(text),
  );
  const asked = waited.find(({ isHandover }) => !isHandover) ?? waited[0];
  if (!asked || hasTexted(key, asked.at)) return {};
  if (asked.isHandover) return { missing: askHandover() };
  const againAt = asked.at + REACTED_MS;
  return hasReacted(key, asked.at) && Date.now() < againAt ? { againAt } : { missing: askPlan() };
};

export const Owed = { Words, ask, ended, owe, plan, settle };
