import { isRecord } from "~~/lib/text";
import { failReason } from "~~/shared/api/refusal";
import { capital } from "./label.ts";

/** Fails with words that `failReason` finds, so the user reads them as they are. */
export const failWith = (message: string): never => {
  throw Object.assign(new Error(message), { data: { message } });
};

export const asSentence = (line: string): string => (/[.!?]$/.test(line) ? line : `${line}.`);

// A refusal is written lower case for the CLI, so after a head of its own it starts the second sentence on a capital.
export const failSentence = (head: string, reason: string): string => asSentence(`${head}. ${capital(reason)}`);

/** What a failed press says: the server's own words, or what failed and why where those words only give the reason. */
export const failLine = (error: unknown, what: string): string => {
  const reason = failReason(error) ?? what;
  return OwnerAsks.saying(what.replace(/\.$/, ""), reason) ?? asSentence(reason);
};

export const withNextStep = (line: string, next: string): string => `${asSentence(line)} ${next}`;

/** Runs what a press asks for, and hands back the sentence for a failure, for the place that was pressed to show. */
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
