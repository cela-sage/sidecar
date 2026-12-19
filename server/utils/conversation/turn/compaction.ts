import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import z from "zod";
import { Json } from "../../../../lib/json.ts";
import type { LiveSession } from "../../../../shared/types/conversation/status.ts";
import { Reminder } from "../../../../shared/utils/conversation/reminder.ts";
import { transcriptIndex } from "../list/transcripts.ts";
import { Holds } from "../reach/hold.ts";
import { isIdle } from "./idle.ts";
import { deliver } from "../reach/inbox.ts";
import { liveSessions } from "../list/index.ts";
import { Lifecycle } from "../process/lifecycle.ts";
import { Moves } from "../list/move.ts";
import { Seats } from "../../team/seats.ts";
import { UsageStore } from "../../usage/store.ts";
import { wake } from "../reach/wake.ts";

export type After = (key: string) => Promise<void>;

type Plan =
  | { kind: "line"; at: number }
  | { kind: "retire"; at: number; asked?: number; afterwards: After }
  | { kind: "next"; at: number; asked?: number; release?: () => void }
  | { kind: "clear"; at: number; woken?: boolean; sleepsAfter?: boolean; afterwards: After }
  | { kind: "after"; at: number; afterwards: () => Promise<void> };

type Kind = Plan["kind"];

interface Step<K extends Kind> {
  key: string;
  session: LiveSession;
  plan: Extract<Plan, { kind: K }>;
}

const LINE_WINDOW_MS = 30_000;
const EXPIRE_MS = 60 * 60_000;

const plans = new Map<string, Plan>();
let isSweeping = false;

const envMs = (name: string, fallback: number): number =>
  z.coerce.number().nonnegative().catch(fallback).parse(process.env[name]);

const settleMs = (): number => envMs("SIDECAR_CONTEXT_SETTLE_MS", 1500);
const compactMs = (): number => envMs("SIDECAR_CONTEXT_COMPACT_MS", 30_000);

const compact = async (key: string): Promise<boolean> => {
  const text = JSON.stringify({ do: "command", name: "compact", args: "" });
  const sent = await deliver({ key, text, canWake: false });
  if (!sent.delivered) console.error(`[context] ${key} did not take /compact: ${sent.reason}`);
  return sent.delivered;
};

const compactedSince = (key: string, at: number): boolean => (UsageStore.held(key)?.compactions?.at(-1)?.at ?? 0) >= at;

const hasSettled = ({ at }: { at: number }): boolean => Date.now() - at >= settleMs();

const isCompacted = async (key: string, plan: { asked?: number }): Promise<boolean> => {
  if (!plan.asked) {
    if (await compact(key)) plan.asked = Date.now();
    return false;
  }
  return compactedSince(key, plan.asked) || Date.now() - plan.asked > compactMs();
};

const STEPS: { [K in Kind]: (step: Step<K>) => Promise<boolean> } = {
  line: async ({ key, session, plan }) => {
    if (!hasSettled(plan)) return false;
    if (!isIdle(session)) return Date.now() - plan.at > LINE_WINDOW_MS;
    const line = Seats.lineOf(key);
    const tokens = UsageStore.held(key)?.context.tokens;
    if (!line || !tokens || tokens <= line) return true;
    console.info(`[context] compacting ${key} at ${tokens} past its line of ${line}`);
    await compact(key);
    return true;
  },
  retire: async ({ key, session, plan }) => {
    if (session.presence === "offline") return true;
    if (!hasSettled(plan) || !isIdle(session) || !(await isCompacted(key, plan))) return false;
    console.info(`[context] ${key} finished its task, so it goes offline`);
    await plan.afterwards(key);
    return true;
  },
  next: async ({ key, session, plan }) => {
    if (session.presence === "offline" || !isIdle(session)) return false;
    return isCompacted(key, plan);
  },
  clear: async ({ key, session, plan }) => {
    if (session.presence === "offline") {
      if (!plan.woken) void wake(key);
      plan.woken = true;
      plan.sleepsAfter = true;
      return false;
    }
    if (!isIdle(session)) return false;
    const { to } = await Lifecycle.clear(key);
    console.info(`[context] cleared ${key} at the milestone, now ${to}`);
    if (plan.sleepsAfter) await plan.afterwards(to);
    return true;
  },
  after: async ({ session, plan }) => {
    if (session.presence !== "offline" && (!hasSettled(plan) || !isIdle(session))) return false;
    await plan.afterwards();
    return true;
  },
};

const stepOf = <K extends Kind>(kind: K, step: Step<K>): Promise<boolean> => STEPS[kind](step);

const finish = (key: string, plan: Plan): void => {
  if (plans.get(key) === plan) plans.delete(key);
  if (plan.kind === "next") plan.release?.();
};

const sweep = async (): Promise<void> => {
  if (isSweeping || !plans.size) return;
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

const set = (given: string, plan: Plan): void => {
  const key = Moves.latest(given);
  const was = plans.get(key);
  if (was?.kind === "next") was.release?.();
  plans.set(key, plan);
};

const turnEnded = (given: string): void => {
  const key = Moves.latest(given);
  if (!plans.has(key)) plans.set(key, { kind: "line", at: Date.now() });
};

const retire = (key: string, afterwards: After): void => set(key, { kind: "retire", at: Date.now(), afterwards });

const clear = (key: string, afterwards: After): void =>
  set(key, { kind: "clear", at: Date.now(), afterwards, sleepsAfter: plans.get(Moves.latest(key))?.kind === "retire" });

const after = (key: string, afterwards: () => Promise<void>): void =>
  set(key, { kind: "after", at: Date.now(), afterwards });

// Words sent while it compacts would start the task on the old context, so they wait behind an idle or sleeping one.
const next = (given: string): void => {
  const key = Moves.latest(given);
  const session = liveSessions({ scope: "live", key }).find((one) => one.key === key);
  if (session?.presence === "offline" || session?.status === "idle") {
    let release = (): void => undefined;
    Holds.hold(key, new Promise<void>((done) => (release = done)));
    return set(key, { kind: "next", at: Date.now(), release });
  }
  set(key, { kind: "next", at: Date.now() });
};

export const Compaction = { after, clear, next, retire, sweep, turnEnded };

const Row = z.object({
  isCompactSummary: z.literal(true),
  timestamp: z.string().transform((stamp) => Date.parse(stamp)),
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

export const sizesOf = (line: string): CompactSizes | undefined => {
  if (!line.includes('"compact_boundary"')) return undefined;
  const row = Json.parse(Boundary, line);
  return row && { before: row.compactMetadata.preTokens, after: row.compactMetadata.postTokens };
};

// A transcript runs to hundreds of megabytes, so it is streamed and only the lines that name a summary are parsed.
export const summaryOf = async ({ key, at }: { key: string; at: number }): Promise<string | undefined> => {
  const path = transcriptIndex().get(key)?.path;
  if (!path) return undefined;
  const input = createReadStream(path);
  try {
    for await (const line of createInterface({ input, crlfDelay: Infinity })) {
      if (!line.includes('"isCompactSummary":true')) continue;
      const row = Json.parse(Row, line);
      if (row?.timestamp !== at) continue;
      const { content } = row.message;
      return Reminder.strip(typeof content === "string" ? content : content.map((part) => part.text ?? "").join(""));
    }
    return undefined;
  } finally {
    input.destroy();
  }
};
