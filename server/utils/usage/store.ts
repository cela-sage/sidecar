import { isDeepStrictEqual } from "node:util";
import { sumBy } from "es-toolkit";
import z from "zod";
import { Documents } from "../../db/documents.ts";
import * as Events from "../../db/events.ts";
import { ContextPartKind, type SessionUsage } from "../../../shared/types/usage.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { RateLimits } from "../../../shared/utils/rate-limits.ts";
import { Account } from "../account.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { Plan } from "./plan.ts";

const Item = z.object({ name: z.string(), tokens: z.number().min(0) });

const Breakdown = z.object({
  model: z.string(),
  parts: z.array(
    z.object({ kind: z.enum(ContextPartKind), tokens: z.number().min(0), items: z.array(Item).optional() }),
  ),
  autoCompactPercent: z.number().min(0).optional(),
});

const Reading = z.object({
  context: z.object({
    window: z.number().positive(),
    tokens: z.number().min(0).optional(),
    percent: z.number().min(0).optional(),
  }),
  rateLimits: RateLimits,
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
  account: z.string().optional(),
  compactions: z.array(Sizes.extend({ at: z.number() })).optional(),
});
type Held = z.infer<typeof Held>;

const KEPT_COMPACTIONS = 50;

const KIND = "usage";

const MIXED = "mixed";

const heldOf = (key: string): Held | undefined => Documents.get({ kind: KIND, key, schema: Held });

const held = (key: string): SessionUsage | undefined => {
  const own = heldOf(key);
  return own && { ...own.usage, ...(own.compactions?.length ? { compactions: own.compactions } : {}) };
};

// An agent can go on with the login it began on, so once it told figures under two accounts nobody knows whose the next are.
const hearLimits = async (key: string, rateLimits: SessionUsage["rateLimits"]): Promise<void> => {
  const { id = "", isSignedIn } = await Account.readNow();
  const own = heldOf(key);
  if (!own || (!isSignedIn && Plan.held().account)) return;
  const now = Account.unnamed(id);
  const { account = now } = own;
  if (own.account !== MIXED)
    Documents.put({ kind: KIND, key, value: { ...own, account: account === now ? now : MIXED } });
  if (account === now) Plan.moved(rateLimits, id);
  else Plan.doubted();
};

const answer = (key: string, { compaction, ...usage }: z.infer<typeof Post>): void => {
  const before = held(key);
  const account = heldOf(key)?.account;
  const compactions = compaction
    ? [...(before?.compactions ?? []), { at: Date.now(), ...compaction }].slice(-KEPT_COMPACTIONS)
    : before?.compactions;
  const next: SessionUsage = { ...usage, ...(compactions?.length ? { compactions } : {}) };
  const kept = { at: Date.now(), usage, ...(compactions?.length ? { compactions } : {}), ...filled({ account }) };
  Documents.put({ kind: KIND, key, value: kept });
  if (!isDeepStrictEqual(before?.rateLimits, usage.rateLimits))
    void hearLimits(key, usage.rateLimits).catch((error: unknown) =>
      console.error(`[usage] could not tell whose figures ${key} has`, error),
    );
  if (!isDeepStrictEqual(before, next)) Events.publish({ topic: "usage.changed", key, data: { key } });
};

const hasCompacted = (key: string, since: number): boolean => (held(key)?.compactions?.at(-1)?.at ?? 0) >= since;

const compacted = (key: string, { before, after }: { before: number; after: number }): void => {
  const usage = held(key);
  if (!usage) return;
  const { breakdown, context, rateLimits } = usage;
  const fixed = breakdown?.parts.filter(({ kind }) => kind !== "conversation" && kind !== "summary") ?? [];
  const tokens = after + sumBy(fixed, (part) => part.tokens);
  const percent = Math.round((tokens / context.window) * 100);
  answer(key, {
    context: { ...context, tokens, percent },
    rateLimits,
    compaction: { before, after: tokens, summary: after },
  });
};

// A mod older than the one that posts usage would read the ask as a message to Claude, so only a conversation that has posted is asked.
const askAgain = (key: string): void => {
  const own = held(key);
  if (!own) return;
  const summary = own.compactions?.at(-1)?.summary;
  void deliver({ key, text: JSON.stringify({ do: "breakdown", summary }), canWake: false }).catch((error: unknown) =>
    console.error(`[usage] could not ask ${key}`, error),
  );
};

const askBreakdown = (key: string): void => {
  if (!held(key)?.breakdown) askAgain(key);
};

export const UsageStore = { answer, askAgain, askBreakdown, compacted, hasCompacted, held, Post };
