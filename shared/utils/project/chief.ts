import z from "zod";

const REPLY_MOST = 32;
const Name = z.string().trim().min(1).max(60);

const Change = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("undo") }),
  z.object({ kind: z.literal("add"), name: Name, home: Name.optional(), note: z.string().optional() }),
  z.object({ kind: z.literal("remove"), name: Name }),
  z.object({ kind: z.literal("rename"), name: Name, to: Name }),
  z.object({ kind: z.literal("merge"), name: Name, into: Name }),
  z.object({ kind: z.literal("move"), name: Name, into: Name }),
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
  z.object({ kind: z.literal("draw"), name: Name, told: z.string().trim().min(1).max(1000) }),
  z.object({ kind: z.literal("rule"), name: Name, told: z.string().trim().min(1) }),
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

/** One change to the chart, which the user can type in plain words or Chief of Staff can make. */
export type ChartChange = z.infer<typeof Change>;
/** What Chief of Staff does with an ask while a project is set up, one line at a time. */
export type ChiefAct = z.infer<typeof Act>;
export type ChiefLine = z.infer<typeof Line>;

export const Chief = { Act, Line };
