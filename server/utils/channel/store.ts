import z from "zod";
import { Documents } from "../../db/documents.ts";
import { Streams } from "../../db/streams.ts";
import { AgentAct } from "../../../shared/types/conversation/status.ts";
import { MessageAttachment } from "../../../shared/types/conversation/turn/message.ts";
import { Answer } from "../../../shared/types/question.ts";
import { Role, type Renamed } from "../../../shared/types/workstream/state.ts";
import { mintId } from "../../../shared/utils/text.ts";

const Said = { id: z.string(), at: z.string() };
const By = { by: z.string().optional() };
const Keys = z.array(z.string());
const Reacted = { post: z.string(), by: z.string(), emoji: z.string() };

const Entry = z.discriminatedUnion("kind", [
  z.object({
    ...Said,
    kind: z.literal("post"),
    by: z.string(),
    text: z.string(),
    thread: z.string().optional(),
    attached: z.array(MessageAttachment).optional(),
    broadcast: z.literal(true).optional(),
    finished: z.literal(true).optional(),
    options: z.array(Answer).optional(),
    mentions: z.object({
      keys: Keys,
      outside: Keys,
      all: z.literal(true).optional(),
      user: z.literal(true).optional(),
    }),
  }),
  z.object({
    ...Said,
    kind: z.literal("reach"),
    post: z.string(),
    notified: Keys,
    missed: Keys,
    repeated: Keys.default([]),
    asleep: Keys.default([]),
  }),
  z.object({
    ...Said,
    ...By,
    kind: z.literal("join"),
    key: z.string(),
    title: z.string(),
    role: z.enum(Role),
    offline: z.literal(true).optional(),
    note: z.string().optional(),
  }),
  z.object({
    ...Said,
    ...By,
    kind: z.literal("invite"),
    key: z.string(),
    title: z.string(),
    role: z.enum(Role),
    offline: z.literal(true).optional(),
  }),
  z.object({ ...Said, ...By, kind: z.literal("uninvite"), key: z.string() }),
  z.object({ ...Said, ...By, kind: z.literal("offline"), keys: Keys, confirmed: z.literal(true).optional() }),
  z.object({ ...Said, ...By, kind: z.literal("online"), keys: Keys }),
  z.object({ ...Said, kind: z.literal("control"), by: z.string(), key: z.string(), act: z.enum(AgentAct) }),
  z.object({ ...Said, kind: z.literal("removed"), keys: Keys }),
  z.object({ ...Said, kind: z.literal("leave"), keys: Keys }),
  z.object({ ...Said, ...By, kind: z.literal("clear"), from: z.string(), to: z.string() }),
  z.object({ ...Said, ...By, kind: z.literal("unclear"), from: z.string(), to: z.string() }),
  z.object({ ...Said, ...By, kind: z.literal("respawn"), from: z.string(), to: z.string() }),
  z.object({ ...Said, ...By, kind: z.literal("assign"), from: z.string(), to: z.string() }),
  z.object({ ...Said, kind: z.literal("branch"), from: z.string(), to: z.string() }),
  z.object({ ...Said, kind: z.literal("move"), from: z.string(), to: z.string() }),
  z.object({ ...Said, ...By, kind: z.literal("archive") }),
  z.object({ ...Said, ...By, kind: z.literal("restore") }),
  z.object({ ...Said, kind: z.literal("read"), key: z.string(), upto: z.string(), post: z.string().optional() }),
  z.object({ ...Said, kind: z.literal("dm"), from: z.string(), to: z.string(), text: z.string() }),
  z.object({ ...Said, ...Reacted, kind: z.literal("react") }),
  z.object({ ...Said, ...Reacted, kind: z.literal("unreact") }),
  z.object({ ...Said, kind: z.literal("heard"), post: z.string(), emoji: z.string() }),
  z.object({ ...Said, kind: z.literal("told"), post: z.string() }),
  z.object({ ...Said, kind: z.literal("withdraw"), post: z.string(), by: z.string() }),
]);

const Offset = z.number().int().nonnegative();

export type ChannelEntry = z.infer<typeof Entry>;
export type PostMentions = Extract<ChannelEntry, { kind: "post" }>["mentions"];
type Unsaid<T> = T extends unknown ? Omit<T, "id" | "at"> & { at?: string } : never;
export type NewEntry = Unsaid<ChannelEntry>;

const PREFIX = "channel:";
const OFFSET = "channel-offset";

const append = (slug: string, entry: NewEntry): ChannelEntry => {
  const saved: ChannelEntry = { id: mintId(8), at: new Date().toISOString(), ...entry };
  Streams.append({ stream: `${PREFIX}${slug}`, body: saved, at: saved.at });
  return saved;
};

const read = (slug: string): ChannelEntry[] => Streams.read({ stream: `${PREFIX}${slug}`, schema: Entry });

const slugs = (): string[] => Streams.names(PREFIX);

const offset = (slug: string): number => Documents.get({ kind: OFFSET, key: slug, schema: Offset }) ?? 0;

const advance = (slug: string, to: number): void => Documents.put({ kind: OFFSET, key: slug, value: to });

// The offset moves with the stream, or the renamed channel would catch up on the whole event log again.
const carry = ({ from, to }: Renamed): void => {
  Streams.rename(`${PREFIX}${from}`, `${PREFIX}${to}`);
  Documents.rekey({ kind: OFFSET, from, to });
};

export const ChannelStore = { advance, append, carry, offset, read, slugs };
