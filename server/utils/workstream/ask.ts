import { orderBy } from "es-toolkit";
import z from "zod";
import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { AskKind, type AskThread, type TaskAsk, type Thread, Who } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";

export interface AskAnswer {
  text: string;
  option?: number;
}

export const WHO = z.enum(Who);

const Schema = z.object({
  kind: z.enum(AskKind),
  from: z.string().optional(),
  options: z.array(z.string()).default([]),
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

const pickOf = (options: string[], given?: number): number | undefined => {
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
  return { text: options[option - 1] ?? answer, option };
};

export const Ask = { answerOf, of: asksOf, parse, pending, pickOf, questionOf };
