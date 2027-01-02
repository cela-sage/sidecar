import z from "zod";
import { Streams } from "../../db/streams.ts";
import { Answer } from "../../../shared/types/question.ts";
import { ReviewVerdict, SaidBy, type HistoryEntry } from "../../../shared/types/workstream/history.ts";
import {
  AskKind,
  Priority,
  Role,
  TaskState,
  Tester,
  TicketLabel,
  WorkstreamKind,
  type Renamed,
} from "../../../shared/types/workstream/state.ts";
import { WHO } from "./ask.ts";

const Said = {
  at: z.string(),
  who: WHO,
  from: z.string().optional(),
  by: z.enum(SaidBy).optional(),
  proposedBy: z.string().optional(),
};
const Move = z.object({ was: z.enum(TaskState), now: z.enum(TaskState) });
const Kind = z.enum(AskKind);
const ChannelWhere = z.object({ kind: z.literal("channel"), slug: z.string(), post: z.string() });
const MentionWhere = z.discriminatedUnion("kind", [
  ChannelWhere,
  z.object({ kind: z.literal("conversation"), key: z.string() }),
  z.object({ kind: z.literal("ticket"), slug: z.string() }),
]);

const Entry = z.discriminatedUnion("kind", [
  z.object({ ...Said, kind: z.literal("turn"), text: z.string() }),
  z.object({ ...Said, kind: z.literal("message"), text: z.string(), to: z.string(), role: z.enum(Role).optional() }),
  z.object({
    ...Said,
    kind: z.literal("state"),
    move: Move,
    reason: z.string().optional(),
    on: z.string().optional(),
    testing: z.array(z.enum(Tester)).optional().catch(undefined),
  }),
  z.object({
    ...Said,
    kind: z.literal("ticket"),
    label: z.enum(TicketLabel).optional(),
    priority: z.enum(Priority).optional(),
    bug: z.boolean().optional(),
    team: z.string().optional(),
  }),
  z.object({
    ...Said,
    kind: z.literal("review"),
    step: z.enum(Tester),
    verdict: z.enum(ReviewVerdict),
    note: z.string().optional(),
    move: Move.optional(),
  }),
  z.object({ ...Said, kind: z.literal("assign"), project: z.string(), move: Move.optional() }),
  z.object({ ...Said, kind: z.literal("content"), parts: z.array(z.string()) }),
  z.object({
    ...Said,
    kind: z.literal("ask"),
    thread: z.string(),
    ask: Kind,
    text: z.string(),
    options: z.array(Answer),
    again: z.literal(true).optional(),
    move: Move.optional(),
  }),
  z.object({
    ...Said,
    kind: z.literal("withdraw"),
    thread: z.string(),
    ask: Kind,
    text: z.string(),
    move: Move.optional(),
  }),
  z.object({
    ...Said,
    kind: z.literal("judge"),
    thread: z.string(),
    text: z.string(),
    pick: z.number().optional(),
    settled: z.literal(true).optional(),
    move: Move.optional(),
  }),
  z.object({
    ...Said,
    kind: z.literal("decide"),
    thread: z.string(),
    ask: Kind,
    text: z.string(),
    option: z.number().optional(),
    move: Move.optional(),
    recordedBy: z.string().optional(),
  }),
  z.object({ ...Said, kind: z.literal("rename"), was: z.string(), now: z.string() }),
  z.object({ ...Said, kind: z.literal("describe"), was: z.string().optional(), now: z.string().optional() }),
  z.object({ ...Said, kind: z.literal("kind"), now: z.enum(WorkstreamKind) }),
  z.object({ ...Said, kind: z.literal("domain"), was: z.string().optional(), now: z.string() }),
  z.object({ ...Said, kind: z.literal("no-lead"), why: z.string() }),
  z.object({ ...Said, kind: z.literal("onboard"), project: z.string(), told: z.string().optional() }),
  z.object({ ...Said, kind: z.literal("allocate"), key: z.string(), tokens: z.number() }),
  z.object({
    ...Said,
    kind: z.literal("raise"),
    key: z.string(),
    model: z.string(),
    effort: z.string(),
    tokens: z.number(),
  }),
  z.object({ ...Said, kind: z.literal("hired"), team: z.string(), text: z.string() }),
  z.object({ ...Said, kind: z.literal("remove"), stopped: z.array(z.string()) }),
  z.object({ ...Said, kind: z.literal("offline"), name: z.string() }),
  z.object({ ...Said, kind: z.literal("mention"), where: MentionWhere, source: z.string() }),
  z.object({
    ...Said,
    kind: z.literal("answer"),
    where: ChannelWhere,
    asked: z.string(),
    text: z.string(),
    source: z.string(),
    verdict: z.enum(["yes", "no"]).optional(),
  }),
  z.object({ ...Said, kind: z.literal("read") }),
]) satisfies z.ZodType<HistoryEntry>;

const streamOf = (slug: string): string => `history:${slug}`;
const trashedOf = (slug: string): string => `trashed-history:${slug}`;

const append = (slug: string, entry: HistoryEntry): void =>
  Streams.append({ stream: streamOf(slug), body: entry, at: entry.at });

const read = (slug: string): HistoryEntry[] => Streams.read({ stream: streamOf(slug), schema: Entry });

const movedAt = (slug: string, state: TaskState): string | undefined =>
  read(slug).findLast((entry) => entry.kind === "state" && entry.move.now === state)?.at;

const signature = (slug: string): string | undefined => Streams.signature(streamOf(slug));

const trash = (slug: string): void => Streams.rename(streamOf(slug), trashedOf(slug));

const restore = (slug: string): void => Streams.rename(trashedOf(slug), streamOf(slug));

const carry = ({ from, to }: Renamed): void => Streams.rename(streamOf(from), streamOf(to));

export const TaskHistory = { append, carry, movedAt, read, restore, signature, trash };
