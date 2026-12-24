import z from "zod";
import { Voices } from "./voice.ts";

const REPLY_MOST = 32;
const SAYS_MOST = 80;
const Name = z.string().trim().min(1).max(60);

const Suggested = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("add"), name: Name, home: Name.optional(), note: z.string().optional() }),
  z.object({ kind: z.literal("merge"), name: Name, into: Name }),
  z.object({ kind: z.literal("move"), name: Name, into: Name }),
]);
const Change = z.discriminatedUnion("kind", [
  ...Suggested.options,
  z.object({ kind: z.literal("undo") }),
  z.object({ kind: z.literal("remove"), name: Name }),
  z.object({ kind: z.literal("rename"), name: Name, to: Name }),
]);
const Act = z.discriminatedUnion("kind", [
  ...Change.options,
  z.object({ kind: z.literal("folder"), name: Name }),
  z.object({ kind: z.literal("leave"), name: Name }),
  z.object({
    kind: z.literal("project"),
    name: Name.optional(),
    tag: z.string().trim().min(1).max(12).optional(),
  }),
  z.object({ kind: z.literal("icon"), name: Name, icon: z.string() }),
  z.object({
    kind: z.literal("draw"),
    name: Name,
    says: z.string().trim().min(1).max(SAYS_MOST).optional().catch(undefined),
    told: z.string().trim().min(1).max(1000),
  }),
  z.object({ kind: z.literal("logo") }),
  z.object({ kind: z.literal("image") }),
  z.object({ kind: z.literal("rule"), name: Name, told: z.string().trim().min(1) }),
  z.object({ kind: z.literal("pick"), name: Name.optional(), voice: Voices.Name }),
  z.object({ kind: z.literal("voice"), name: Name.optional(), told: z.string().trim().min(1).max(1200) }),
  z.object({
    kind: z.literal("say"),
    text: z.string().trim().min(1),
    /** What they can press to answer it when it asks something, the yes first. */
    replies: z.array(z.string().trim().min(1).max(REPLY_MOST)).max(2).optional().catch(undefined),
  }),
]);
const Line = z.discriminatedUnion("kind", [
  ...Act.options,
  z.object({ kind: z.literal("done") }),
  z.object({ kind: z.literal("failed"), failure: z.string() }),
]);

const Suggestion = z.object({
  suggest: z.string().trim().min(1).max(REPLY_MOST),
  does: z.array(Suggested).min(1).max(4),
});

/** One change to the chart, which the user can type in plain words or Chief of Staff can make. */
export type ChartChange = z.infer<typeof Change>;
/** What Chief of Staff does with an ask while a project is set up, one line at a time. */
export type ChiefAct = z.infer<typeof Act>;
export type ChiefLine = z.infer<typeof Line>;
/** What the user might ask for next, in their words, with the changes it makes ready to be made. */
export type ChartSuggestion = z.infer<typeof Suggestion>;

export const Chief = { Act, Line, Suggestion };
