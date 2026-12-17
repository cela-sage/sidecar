import { randomUUID } from "node:crypto";
import type { ZodType } from "zod";
import { deliver } from "../conversation/reach/inbox.ts";

const ANSWER_MS = 4000;

export interface AskOf<T> {
  key: string;
  name: string;
  args?: string;
  schema: ZodType<T>;
  waitsMs?: number;
}

export interface AskedOf<T> {
  isReached: boolean;
  answer?: T;
}

const waiting = new Map<string, (answer: unknown) => void>();

const heard = (id: string, answer: unknown): void => waiting.get(id)?.(answer);

// An older mod prints a not-run row for a command it doesn't know, where an unknown control would land as words for Claude.
const session = async <T>({ key, name, args, schema, waitsMs = ANSWER_MS }: AskOf<T>): Promise<AskedOf<T>> => {
  const id = randomUUID();
  const answered = new Promise<unknown>((resolve) => {
    const timer = setTimeout(() => resolve(undefined), waitsMs);
    waiting.set(id, (answer) => {
      clearTimeout(timer);
      resolve(answer);
    });
  });
  const text = JSON.stringify({ do: "command", name, args: args ? `${id} ${args}` : id });
  const sent = await deliver({ key, canWake: false, text });
  const raw = sent.delivered ? await answered : undefined;
  waiting.delete(id);
  const parsed = schema.safeParse(raw);
  return { isReached: sent.delivered, ...(parsed.success ? { answer: parsed.data } : {}) };
};

export const Asked = { heard, session };
