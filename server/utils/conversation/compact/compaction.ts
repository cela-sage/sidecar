import z from "zod";
import { Pace } from "../../../../lib/pace.ts";
import type { LiveSession } from "../../../../shared/types/conversation/status.ts";
import { ClaudeBook } from "../../claude/book.ts";
import { EventSweep } from "../../event/sweep.ts";
import { isResting } from "../turn/idle.ts";
import { deliver } from "../reach/inbox.ts";
import { liveSessions } from "../list/index.ts";
import { Moves } from "../list/move.ts";
import { Seats } from "../../team/seats.ts";
import { UsageStore } from "../../usage/store.ts";
import { Env } from "../../../../lib/env.ts";

const LINE_WINDOW_MS = 30_000;
const POLL_MS = 250;
const SHORT = 100_000;

const endedAt = new Map<string, number>();

const tokensOf = (key: string): number => UsageStore.held(key)?.context.tokens ?? 0;

const compact = async (key: string): Promise<boolean> => {
  const text = JSON.stringify({ do: "command", name: "compact", args: "" });
  const sent = await deliver({ key, text, canWake: false });
  if (!sent.delivered) console.error(`[context] ${key} did not take /compact: ${sent.reason}`);
  return sent.delivered;
};

export interface Shortening {
  key: string;
  why: string;
  above?: number;
}

/** Compacts a conversation that holds more than `above` tokens, and is done once the compaction is. */
const shorten = async ({ key, why, above = SHORT }: Shortening): Promise<void> => {
  const tokens = tokensOf(key);
  if (tokens <= above) return;
  const asked = Date.now();
  console.info(`[context] compacting ${key} at ${tokens}, ${why}`);
  if (!(await compact(key))) return;
  if (!(await Pace.until(() => UsageStore.hasCompacted(key, asked), { every: POLL_MS, within: Env.context.compactMs })))
    console.error(`[context] ${key} said nothing of its compaction, so it keeps what it holds`);
};

// A turn that ends often starts the next one at once, so a conversation has a moment to come to rest.
const holdLine = async (session: LiveSession, since: number): Promise<boolean> => {
  const { key } = session;
  if (!isResting(session)) return Date.now() - since > LINE_WINDOW_MS;
  const softLine = Seats.softLineOf(key);
  const tokens = tokensOf(key);
  if (!softLine || tokens <= softLine) return true;
  console.info(`[context] compacting ${key} at ${tokens} past its soft line of ${softLine}`);
  await compact(key);
  return true;
};

const carry = async (): Promise<void> => {
  if (!endedAt.size) return;
  const sessions = new Map(liveSessions({ scope: "live" }).map((one) => [one.key, one]));
  for (const [key, since] of [...endedAt]) {
    if (ClaudeBook.isAway(key)) continue;
    const session = sessions.get(key);
    const isDone =
      !session ||
      (await holdLine(session, since).catch((error: unknown) => {
        console.error(`[context] could not hold ${key} to its line`, error);
        return true;
      }));
    if (isDone && endedAt.get(key) === since) endedAt.delete(key);
  }
};

const sweep = EventSweep.of({
  topics: ["background.changed", "claude.changed", "conversation.changed"],
  run: carry,
  failure: "[context] could not look at whom to compact",
});

const settled = Pace.spaced({ apartMs: 0, settleMs: Env.context.settleMs }, (key) => {
  endedAt.set(key, Date.now());
  sweep.soon();
});

const turnEnded = (given: string): void => settled.soon(Moves.latest(given));

export const Compaction = { shorten, start: sweep.start, turnEnded };

const Boundary = z.object({
  subtype: z.literal("compact_boundary"),
  compactMetadata: z.object({ preTokens: z.number(), postTokens: z.number() }),
});

export interface CompactSizes {
  before: number;
  after: number;
}

export const sizesOf = (entry: Record<string, unknown>): CompactSizes | undefined => {
  if (entry.subtype !== "compact_boundary") return undefined;
  const { data } = Boundary.safeParse(entry);
  return data && { before: data.compactMetadata.preTokens, after: data.compactMetadata.postTokens };
};
