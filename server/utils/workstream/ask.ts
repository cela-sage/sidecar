import { orderBy } from "es-toolkit";
import z from "zod";
import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { Answer } from "../../../shared/types/question.ts";
import type { Move } from "../../../shared/types/workstream/history.ts";
import {
  AskKind,
  type AskThread,
  type TaskAsk,
  type TaskFile,
  type TaskState,
  type Thread,
  Who,
} from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Threads } from "../comment/thread.ts";
import type { Caller } from "./caller.ts";
import { TaskFiles } from "./file.ts";

export interface AskAnswer {
  text: string;
  option?: number;
}

export interface PendingAsk {
  opened: TaskFile;
  threads: Thread[];
  thread: AskThread;
}

export interface MovedAsk {
  file: TaskFile;
  move?: Move;
}

export interface OwnAsk {
  given: string;
  caller: Caller;
  n?: string;
}

interface Resolving {
  ask: TaskAsk;
  at: string;
  resolvedBy: "claude" | "user";
}

export const WHO = z.enum(Who);

const Schema = z.object({
  kind: z.enum(AskKind),
  from: z.string().optional(),
  options: z.array(Answer).default([]),
  verdict: z
    .object({
      who: z.enum(["DL", "PL"]).optional(),
      from: z.string().optional(),
      text: z.string(),
      pick: z.number().int().positive().optional(),
      at: z.string(),
    })
    .optional(),
  decision: z
    .object({
      who: WHO,
      from: z.string().optional(),
      text: z.string(),
      option: z.number().int().positive().optional(),
      at: z.string(),
      recordedBy: z.string().optional(),
    })
    .optional(),
}) satisfies z.ZodType<TaskAsk>;

const parse = (raw: unknown): TaskAsk | undefined => Schema.safeParse(raw).data;

const asksOf = (threads: Thread[]): AskThread[] =>
  threads.flatMap((one) => {
    const ask = parse(one.ask);
    return ask ? [{ ...one, ask }] : [];
  });

const pending = (threads: Thread[], n?: string): AskThread => {
  const asks = asksOf(threads);
  const open = asks.filter((one) => one.status !== "resolved");
  const [newest] = orderBy(open, [({ at }) => String(at)], ["desc"]);
  const hit = n ? asks.find((one) => String(one.n) === n || one.id === n) : newest;
  if (!hit)
    throw new Refusal(n ? `no escalation or hire #${n} on this task` : "nothing on this task waits on a decision", 2);
  if (hit.status === "resolved") throw new Refusal(`#${n} is settled already${settledBy(hit.ask.decision)}`, 2);
  return hit;
};

const settledBy = (decision: TaskAsk["decision"]): string => {
  if (decision?.recordedBy) return ` on ${SidecarConfig.user()}'s word`;
  if (!decision || decision.who === "YOU") return "";
  return ` by ${Workstreams.SETTLER_NAME[Workstreams.settlerOf(decision.who)]}`;
};

const pickOf = (options: Answer[], given?: number): number | undefined => {
  if (!given) return undefined;
  if (!Number.isInteger(given) || given < 1 || given > options.length)
    throw new Refusal(options.length ? `pick one of 1 to ${options.length}` : "this one has no options to pick", 2);
  return given;
};

const questionOf = (thread: AskThread): string => String(thread.body ?? "");

const answerOf = (thread: AskThread, answer: string): AskAnswer => {
  const { kind, options } = thread.ask;
  const option = /^\d+$/.test(answer.trim()) ? pickOf(options, Number(answer)) : undefined;
  if (!option) return { text: answer.trim() };
  if (kind === "hire") return { text: `${option === 1 ? "Approved" : "Refused"}: ${questionOf(thread)}`, option };
  return { text: options[option - 1]?.label ?? answer, option };
};

const move = (file: TaskFile, now: TaskState): MovedAsk => {
  const was = file.task.state;
  if (was === now) return { file };
  return { file: TaskFiles.restamp(file, { ...file.task, state: now }), move: { was, now } };
};

const on = (given: string, n?: string): PendingAsk => {
  const opened = TaskFiles.open(given);
  const threads = Threads.read(opened.path);
  return { opened, threads, thread: pending(threads, n) };
};

/** Only whoever asked changes a question or takes it back, and with no number it is the newest of theirs. */
const ownOn = ({ given, caller: { from }, n }: OwnAsk): PendingAsk => {
  const opened = TaskFiles.open(given);
  const threads = Threads.read(opened.path);
  const isOwn = ({ ask }: AskThread): boolean => !!from && ask.from === from;
  const thread = pending(n ? threads : asksOf(threads).filter(isOwn), n);
  if (isOwn(thread)) return { opened, threads, thread };
  throw new Refusal(`#${String(thread.n)} is ${thread.ask.from ?? "someone else"}'s question, so it stays theirs`, 2);
};

const save = ({ opened, threads, thread }: PendingAsk): Thread[] => {
  const saved = threads.map((one) => (one.id === thread.id ? thread : one));
  Threads.write(opened.path, saved);
  return saved;
};

const resolve = ({ opened, threads, thread }: PendingAsk, { ask, at, resolvedBy }: Resolving): MovedAsk => {
  const saved = save({ opened, threads, thread: { ...thread, ask, status: "resolved", resolvedBy, updated: at } });
  const isStillBlocked = asksOf(saved).some((one) => one.status !== "resolved" && one.ask.kind === "escalation");
  const unblocks = ask.kind === "escalation" && opened.task.state === "blocked" && !isStillBlocked;
  return unblocks ? move(opened, "running") : { file: opened };
};

export const Ask = { answerOf, move, of: asksOf, on, ownOn, parse, pickOf, questionOf, resolve, save };
