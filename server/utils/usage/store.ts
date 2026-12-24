import { isDeepStrictEqual } from "node:util";
import z from "zod";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import { ContextPartKind, type RateLimit, type SessionUsage } from "../../../shared/types/usage.ts";
import { deliver } from "../conversation/reach/inbox.ts";

const Item = z.object({ name: z.string(), tokens: z.number().min(0) });

const Breakdown = z.object({
  model: z.string(),
  parts: z.array(
    z.object({ kind: z.enum(ContextPartKind), tokens: z.number().min(0), items: z.array(Item).optional() }),
  ),
  autoCompactPercent: z.number().min(0).optional(),
});

// A breakdown is asked for again whenever it is missing, so one in the parts an older mod names is left out, not refused.
const Reading = z.object({
  context: z.object({
    window: z.number().positive(),
    tokens: z.number().min(0).optional(),
    percent: z.number().min(0).optional(),
  }),
  rateLimits: z.array(
    z.object({ kind: z.string().min(1), percentUsed: z.number().min(0), resetsAt: z.string().optional() }),
  ),
  isCompacting: z.literal(true).optional(),
  breakdown: Breakdown.optional().catch(undefined),
}) satisfies z.ZodType<SessionUsage>;

const Sizes = z.object({
  before: z.number().min(0),
  after: z.number().min(0),
  summary: z.number().min(0).optional(),
});
const Post = Reading.extend({ compaction: Sizes.optional() });
const Held = z.object({
  at: z.number(),
  usage: Reading,
  compactions: z.array(Sizes.extend({ at: z.number() })).optional(),
});
type Held = z.infer<typeof Held>;

const KEPT_COMPACTIONS = 50;

const KIND = "usage";

const everyHeld = (): Held[] => Documents.all(KIND, Held).map(({ value }) => value);

const held = (key: string): SessionUsage | undefined => {
  const own = Documents.get({ kind: KIND, key, schema: Held });
  return own && { ...own.usage, ...(own.compactions?.length ? { compactions: own.compactions } : {}) };
};

const answer = (key: string, { compaction, ...usage }: z.infer<typeof Post>): void => {
  const before = held(key);
  const compactions = compaction
    ? [...(before?.compactions ?? []), { at: Date.now(), ...compaction }].slice(-KEPT_COMPACTIONS)
    : before?.compactions;
  const next: SessionUsage = { ...usage, ...(compactions?.length ? { compactions } : {}) };
  Documents.put({ kind: KIND, key, value: { at: Date.now(), usage, ...(compactions?.length ? { compactions } : {}) } });
  if (!isDeepStrictEqual(before, next)) Events.publish({ topic: "usage.changed", key, data: { key } });
};

// The limits are the account's, so the newest reading from any conversation stands for all of them.
const plan = (): RateLimit[] => {
  const [newest] = everyHeld()
    .filter((one) => one.usage.rateLimits.length)
    .toSorted((a, b) => b.at - a.at);
  return newest?.usage.rateLimits ?? [];
};

// A mod older than the one that posts usage would read the ask as a message to Claude, so only a conversation that has posted is asked.
const askBreakdown = (key: string): void => {
  const own = held(key);
  if (!own || own.breakdown) return;
  const summary = own.compactions?.at(-1)?.summary;
  void deliver({ key, text: JSON.stringify({ do: "breakdown", summary }), canWake: false }).catch((error: unknown) =>
    console.error(`[usage] could not ask ${key}`, error),
  );
};

export const UsageStore = { answer, askBreakdown, held, plan, Post };
