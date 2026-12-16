import z from "zod";
import { AskKind, type TaskAsk, Who } from "../../../shared/types/workstream/state.ts";

export const WHO = z.enum(Who);

const Schema = z.object({
  kind: z.enum(AskKind),
  from: z.string().optional(),
  options: z.array(z.string()).default([]),
  verdict: z
    .object({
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

export const Ask = {
  parse: (raw: unknown): TaskAsk | undefined => Schema.safeParse(raw).data,
};
