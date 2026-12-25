import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import z from "zod";
import { Json } from "../../../../lib/json.ts";
import { until } from "../../../../lib/polling.ts";
import type { LiveSession } from "../../../../shared/types/conversation/status.ts";
import { Reminder } from "../../../../shared/utils/conversation/reminder.ts";
import { transcriptOf } from "../list/transcripts.ts";
import { CompactionRules } from "../../team/compaction-rule.ts";
import { Holds } from "../reach/hold.ts";
import { isResting } from "./idle.ts";
import { deliver } from "../reach/inbox.ts";
import { liveSessions } from "../list/index.ts";
import { Background } from "../process/background.ts";
import { Lifecycle } from "../process/lifecycle.ts";
import { Moves } from "../list/move.ts";
import { Seating } from "../../team/seating.ts";
import { Seats } from "../../team/seats.ts";
import { UsageStore } from "../../usage/store.ts";

export type After = (key: string) => Promise<void>;

type Plan =
  | { kind: "line"; at: number }
  | { kind: "cold"; at: number }
  | { kind: "retire"; at: number; summary?: "asked" | "ready"; afterwards: After }
  | { kind: "next"; at: number; release?: () => void };

type Kind = Plan["kind"];

interface Step<K extends Kind> {
  key: string;
  session: LiveSession;
  plan: Extract<Plan, { kind: K }>;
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

const envMs = (name: string, fallback: number): number =>
  z.coerce.number().nonnegative().catch(fallback).parse(process.env[name]);

const settleMs = (): number => envMs("SIDECAR_CONTEXT_SETTLE_MS", 1500);

const coldMs = (): number => envMs("SIDECAR_CONTEXT_COLD_MS", 50 * 60_000);

const compactMs = (): number => envMs("SIDECAR_CONTEXT_COMPACT_MS", 3 * 60_000);

const tokensOf = (key: string): number => UsageStore.held(key)?.context.tokens ?? 0;

const compact = async (key: string): Promise<boolean> => {
  const text = JSON.stringify({ do: "command", name: "compact", args: CompactionRules.of(key).focus ?? "" });
  const sent = await deliver({ key, text, canWake: false });
  if (!sent.delivered) console.error(`[context] ${key} did not take /compact: ${sent.reason}`);
  return sent.delivered;
};

const hasSettled = ({ at }: { at: number }): boolean => Date.now() - at >= settleMs();

const hasCompacted = (key: string, since: number): boolean =>
  (UsageStore.held(key)?.compactions?.at(-1)?.at ?? 0) >= since;

/** Leaves a conversation whose work is over with a summary of it, and waits for that. A short one keeps every word. */
const shorten = async (key: string): Promise<void> => {
  const tokens = tokensOf(key);
  if (tokens <= SHORT) return;
  const asked = Date.now();
  console.info(`[context] compacting ${key} at ${tokens}, its work is over`);
  if (!(await compact(key))) return;
  if (!(await until(() => hasCompacted(key, asked), { every: POLL_MS, within: compactMs() })))
    console.error(`[context] ${key} said nothing of its compaction, so it keeps what it holds`);
};

const STEPS: { [K in Kind]: (step: Step<K>) => Promise<boolean> } = {
  line: async ({ key, session, plan }) => {
    if (!hasSettled(plan)) return false;
    if (!isResting(session)) return Date.now() - plan.at > LINE_WINDOW_MS;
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
  retire: async ({ key, session, plan }) => {
    if (session.presence === "offline") return true;
    if (!hasSettled(plan) || !isResting(session) || plan.summary === "asked") return false;
    await Background.stopScripts(key);
    if (!plan.summary) {
      plan.summary = "asked";
      void shorten(key).finally(() => (plan.summary = "ready"));
      return false;
    }
    console.info(`[context] ${key} finished its task, going offline`);
    await plan.afterwards(key);
    return true;
  },
  next: async ({ key, session }) => {
    if (session.presence === "offline" || !isResting(session)) return false;
    await Background.stopScripts(key);
    const { to } = await Lifecycle.clear(key);
    console.info(`[context] cleared ${key} before another ticket, now ${to}`);
    return true;
  },
};

const stepOf = <K extends Kind>(kind: K, step: Step<K>): Promise<boolean> => STEPS[kind](step);

const finish = (key: string, plan: Plan): void => {
  if (plans.get(key) === plan) plans.delete(key);
  if (plan.kind === "next") plan.release?.();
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
    if (quiet < coldMs()) continue;
    quietSince.delete(key);
    if (quiet < coldMs() + WARM_MS && !plans.has(key)) plans.set(key, { kind: "cold", at: Date.now() });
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
      const session = sessions.get(key);
      if (!session || Date.now() - plan.at > EXPIRE_MS) {
        finish(key, plan);
        continue;
      }
      const isDone = await stepOf(plan.kind, { key, session, plan }).catch((error: unknown) => {
        console.error(`[context] could not carry ${plan.kind} on ${key}`, error);
        return true;
      });
      if (isDone) finish(key, plan);
    }
  } finally {
    isSweeping = false;
  }
};

const set = (key: string, plan: Plan): void => {
  const was = plans.get(key);
  if (was?.kind === "next") was.release?.();
  plans.set(key, plan);
};

const turnEnded = (given: string): void => {
  const key = Moves.latest(given);
  quietSince.set(key, Date.now());
  if (!plans.has(key)) plans.set(key, { kind: "line", at: Date.now() });
};

const retire = (given: string, afterwards: After): void =>
  set(Moves.latest(given), { kind: "retire", at: Date.now(), afterwards });

/** Keeps a conversation online that its last task was about to take offline. */
const stay = (given: string): void => {
  const key = Moves.latest(given);
  if (plans.get(key)?.kind === "retire") plans.delete(key);
};

// Words that land before the clear would start the task on the old ticket, so they wait for it. A turn that no tick is
// behind already works on what it was given, so clearing after it would throw that away.
const next = (given: string): void => {
  const key = Moves.latest(given);
  const session = liveSessions({ scope: "live", key }).find((one) => one.key === key);
  const isRetiring = plans.get(key)?.kind === "retire";
  if (!session || (session.presence === "online" && !isResting(session) && !isRetiring)) return;
  let release = (): void => undefined;
  Holds.hold(key, new Promise<void>((done) => (release = done)));
  set(key, { kind: "next", at: Date.now(), release });
};

export const Compaction = { next, retire, shorten, stay, sweep, turnEnded };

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
