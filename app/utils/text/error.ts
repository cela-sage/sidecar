import { isRecord } from "~~/lib/text";
import { failReason } from "~~/shared/api/refusal";
import { capital } from "./label.ts";

export const failWith = (message: string): never => {
  throw Object.assign(new Error(message), { data: { message } });
};

export const asSentence = (line: string): string => (/[.!?…]$/.test(line) ? line : `${line}.`);

export const failSentence = (head: string, reason: string): string => asSentence(`${head}. ${capital(reason)}`);

export const failLine = (error: unknown, what: string): string => {
  const reason = failReason(error) ?? what;
  return OwnerAsks.saying(what.replace(/\.$/, ""), reason) ?? asSentence(reason);
};

export const withNextStep = (line: string, next: string): string => `${asSentence(line)} ${next}`;

export const failureOf = async (
  run: () => Promise<unknown>,
  say: (error: unknown) => string,
): Promise<string | undefined> => {
  try {
    await run();
    return undefined;
  } catch (error) {
    return say(error);
  }
};

export const isNotFound = (error: unknown): boolean => isRecord(error) && (error.statusCode ?? error.status) === 404;
