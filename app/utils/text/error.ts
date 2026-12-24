import { isRecord } from "~~/lib/text";
// The body's message first, because h3 strips anything outside ASCII from statusMessage.
export const failReason = (error: unknown): string | undefined => {
  if (!isRecord(error)) return undefined;
  const { data, statusMessage } = error;
  const body = isRecord(data) ? data : {};
  return [body.message, body.statusMessage, statusMessage].find(
    (said): said is string => typeof said === "string" && Boolean(said),
  );
};

/** Fails with words that `failReason` finds, so the user reads them as they are. */
export const failWith = (message: string): never => {
  throw Object.assign(new Error(message), { data: { message } });
};

export const asSentence = (line: string): string => (/[.!?]$/.test(line) ? line : `${line}.`);

// A refusal is written lower case for the CLI, so after a head of its own it starts the second sentence on a capital.
export const failSentence = (head: string, reason: string): string =>
  asSentence(`${head}. ${reason.charAt(0).toUpperCase()}${reason.slice(1)}`);

export const failLine = (error: unknown, fallback: string): string => asSentence(failReason(error) ?? fallback);

export const withNextStep = (line: string, next: string): string => `${asSentence(line)} ${next}`;

export const isNotFound = (error: unknown): boolean => isRecord(error) && (error.statusCode ?? error.status) === 404;
