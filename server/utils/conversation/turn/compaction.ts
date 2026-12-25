import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import z from "zod";
import { Json } from "../../../../lib/json.ts";
import type { LiveSession } from "../../../../shared/types/conversation/status.ts";
import type { Role } from "../../../../shared/types/workstream/state.ts";
import { Reminder } from "../../../../shared/utils/conversation/reminder.ts";
import { transcriptOf } from "../list/transcripts.ts";
import { Holds } from "../reach/hold.ts";
import { isIdle, isResting } from "./idle.ts";
import { deliver } from "../reach/inbox.ts";
import { liveSessions } from "../list/index.ts";
import { Background } from "../process/background.ts";
import { Lifecycle } from "../process/lifecycle.ts";
import { Moves } from "../list/move.ts";
import { Seating } from "../../team/seating.ts";
import { Seats } from "../../team/seats.ts";
import { UsageStore } from "../../usage/store.ts";
import { wake } from "../reach/wake.ts";

export type After = (key: string) => Promise<void>;

type Plan =
  | { kind: "line"; at: number }
  | { kind: "retire"; at: number; afterwards: After }
  | { kind: "next"; at: number; release?: () => void }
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
const QA_FOCUS =
  "Keep the ticket slug, checked Done when criteria, saved receipt paths, and open failures or blockers; drop raw log dumps.";

const FOCUS: Record<Role, string> = {
  EA: "Keep active items waiting on the user and unresolved threads; drop old brief dumps since sidecar brief is always re-read live.",
  OA: "Keep the job it was given, what the user added to it, the messages and files sent so far, and open questions; drop raw file dumps.",
  DL: "Keep active ticket slugs, team ownership, open escalations, and user decisions; drop closed tickets and raw CLI output.",
  SL: "Keep the active ticket slug, touched screens and flows, open design decisions, and project conventions; drop raw file dumps.",
  AL: "Keep the active ticket slug, open board tasks and owners, worktree branches, and blockers; drop raw command output and finished tasks.",
  IC: "Keep the active task, edited files, decisions made, and open blockers; drop raw build logs and exploratory file reads.",
};

const plans = new Map<string, Plan>();
let isSweeping = false;

const envMs = (name: string, fallback: number): number =>
  z.coerce.number().nonnegative().catch(fallback).parse(process.env[name]);

const settleMs = (): number => envMs("SIDECAR_CONTEXT_SETTLE_MS", 1500);

const focusOf = (key: string): string => {
  const seat = Seating.of(key);
  if (seat?.ticket) return QA_FOCUS;
  return seat?.role ? FOCUS[seat.role] : "";
};

const compact = async (key: string): Promise<boolean> => {
  const text = JSON.stringify({ do: "command", name: "compact", args: focusOf(key) });
  const sent = await deliver({ key, text, canWake: false });
  if (!sent.delivered) console.error(`[context] ${key} did not take /compact: ${sent.reason}`);
  return sent.delivered;
};

const hasSettled = ({ at }: { at: number }): boolean => Date.now() - at >= settleMs();

const STEPS: { [K in Kind]: (step: Step<K>) => Promise<boolean> } = {
  line: async ({ key, session, plan }) => {
    if (!hasSettled(plan)) return false;
    if (!isResting(session)) return Date.now() - plan.at > LINE_WINDOW_MS;
    const line = Seats.lineOf(key);
    const tokens = UsageStore.held(key)?.context.tokens;
    if (!line || !tokens || tokens <= line) return true;
    console.info(`[context] compacting ${key} at ${tokens} past its line of ${line}`);
    await compact(key);
    return true;
  },
  retire: async ({ key, session, plan }) => {
    if (session.presence === "offline") return true;
    if (!hasSettled(plan) || !isResting(session)) return false;
    await Background.stopScripts(key);
    const cleared = await Lifecycle.clear(key).catch(() => undefined);
    const target = cleared?.to ?? key;
    console.info(`[context] ${key} finished its task, cleared to ${target}, going offline`);
    await plan.afterwards(target);
    return true;
  },
  next: async ({ key, session }) => {
    if (session.presence === "offline" || !isResting(session)) return false;
    await Background.stopScripts(key);
    const { to } = await Lifecycle.clear(key);
    console.info(`[context] cleared ${key} before its next task, now ${to}`);
    return true;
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
