import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import z from "zod";
import { Json } from "../../../../lib/json.ts";
import { Pace } from "../../../../lib/pace.ts";
import type { LiveSession } from "../../../../shared/types/conversation/status.ts";
import { Reminder } from "../../../../shared/utils/conversation/reminder.ts";
import { ClaudeBook } from "../../claude/book.ts";
import { transcriptOf } from "../list/transcripts.ts";
import { CompactionRules } from "../../team/compaction-rule.ts";
import { isResting } from "./idle.ts";
import { deliver } from "../reach/inbox.ts";
import { liveSessions } from "../list/index.ts";
import { Moves } from "../list/move.ts";
import { Seating } from "../../team/seating.ts";
import { Seats } from "../../team/seats.ts";
import { UsageStore } from "../../usage/store.ts";
import { Env } from "../../../../lib/env.ts";

interface Plan {
  kind: "line" | "cold";
  at: number;
}

interface Step {
  key: string;
  session: LiveSession;
  plan: Plan;
}

const LINE_WINDOW_MS = 30_000;
const EXPIRE_MS = 60 * 60_000;
const WARM_MS = 8 * 60_000;
const POLL_MS = 250;
const LONG = 200_000;
const SHORT = 100_000;

const plans = new Map<string, Plan>();
const quietSince = new Map<string, number>();
let isSweeping = false;
let hasSeen = false;

const tokensOf = (key: string): number => UsageStore.held(key)?.context.tokens ?? 0;

const compact = async (key: string): Promise<boolean> => {
  const text = JSON.stringify({ do: "command", name: "compact", args: CompactionRules.of(key).focus ?? "" });
  const sent = await deliver({ key, text, canWake: false });
  if (!sent.delivered) console.error(`[context] ${key} did not take /compact: ${sent.reason}`);
  return sent.delivered;
};

/** Leaves a conversation whose work is over with a summary of it, and waits for that. A short one keeps every word. */
const shorten = async (key: string): Promise<void> => {
  const tokens = tokensOf(key);
  if (tokens <= SHORT) return;
  const asked = Date.now();
  console.info(`[context] compacting ${key} at ${tokens}, its work is over`);
  if (!(await compact(key))) return;
  if (!(await Pace.until(() => UsageStore.hasCompacted(key, asked), { every: POLL_MS, within: Env.context.compactMs })))
    console.error(`[context] ${key} said nothing of its compaction, so it keeps what it holds`);
};

const STEPS: Record<Plan["kind"], (step: Step) => Promise<boolean>> = {
  line: async ({ key, session, plan }) => {
    const waited = Date.now() - plan.at;
    if (waited < Env.context.settleMs) return false;
    if (!isResting(session)) return waited > LINE_WINDOW_MS;
    const line = Seats.lineOf(key);
    const tokens = tokensOf(key);
    if (!line || tokens <= line) return true;
    console.info(`[context] compacting ${key} at ${tokens} past its line of ${line}`);
    await compact(key);
    return true;
  },
  cold: async ({ key, session }) => {
    const tokens = tokensOf(key);
    if (session.presence === "offline" || !isResting(session) || !Seating.of(key) || tokens <= LONG) return true;
    console.info(`[context] compacting ${key} at ${tokens} before its cache goes cold`);
    await compact(key);
    return true;
  },
};

// A server that just started heard no turn end, so each conversation counts as quiet since it last wrote.
const seen = (): void => {
  if (hasSeen) return;
  hasSeen = true;
  for (const { key, presence, lastActive } of liveSessions({ scope: "live" }))
    if (presence === "online" && lastActive && !quietSince.has(key)) quietSince.set(key, lastActive);
};

// The prompt cache lasts an hour, and past it a compaction reads the whole conversation at full price, as the next turn would.
const planCold = (): void => {
  seen();
  for (const [key, since] of quietSince) {
    const quiet = Date.now() - since;
    if (quiet < Env.context.coldMs) continue;
    quietSince.delete(key);
    if (quiet < Env.context.coldMs + WARM_MS && !plans.has(key)) plans.set(key, { kind: "cold", at: Date.now() });
  }
};

const sweep = async (): Promise<void> => {
  if (isSweeping) return;
  planCold();
  if (!plans.size) return;
  isSweeping = true;
  try {
    const sessions = new Map(liveSessions({ scope: "live" }).map((one) => [one.key, one]));
    for (const [key, plan] of [...plans]) {
      if (ClaudeBook.isAway(key)) continue;
      const session = sessions.get(key);
      if (!session || Date.now() - plan.at > EXPIRE_MS) {
        plans.delete(key);
        continue;
      }
      const isDone = await STEPS[plan.kind]({ key, session, plan }).catch((error: unknown) => {
        console.error(`[context] could not carry ${plan.kind} on ${key}`, error);
        return true;
      });
      if (isDone && plans.get(key) === plan) plans.delete(key);
    }
  } finally {
    isSweeping = false;
  }
};

const turnEnded = (given: string): void => {
  const key = Moves.latest(given);
  quietSince.set(key, Date.now());
  if (!plans.has(key)) plans.set(key, { kind: "line", at: Date.now() });
};

export const Compaction = { shorten, sweep, turnEnded };

const Row = z.object({
  isCompactSummary: z.literal(true),
  uuid: z.string(),
  message: z.object({
    content: z.union([z.string(), z.array(z.object({ text: z.string().optional() }))]),
  }),
});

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

// A transcript runs to hundreds of megabytes, so it is streamed and only the summary's own line is parsed.
export const summaryOf = async ({ key, row }: { key: string; row: string }): Promise<string | undefined> => {
  const path = transcriptOf(key)?.path;
  if (!path) return undefined;
  const input = createReadStream(path);
  try {
    for await (const line of createInterface({ input, crlfDelay: Infinity })) {
      if (!line.includes('"isCompactSummary":true') || !line.includes(row)) continue;
      const summary = Json.parse(Row, line);
      if (summary?.uuid !== row) continue;
      const { content } = summary.message;
      return Reminder.strip(typeof content === "string" ? content : content.map((part) => part.text ?? "").join(""));
    }
    return undefined;
  } finally {
    input.destroy();
  }
};
