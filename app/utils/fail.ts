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

// A refusal is written lower case for the CLI, so after a head of its own it starts the second sentence on a capital.
export const failSentence = (head: string, reason: string): string =>
  `${head}. ${reason.charAt(0).toUpperCase()}${reason.slice(1)}`;

// The second sentence of a failure says what to do next, so the first ends on a full stop before it.
export const nextStep = (sentence: string, next: string): string => `${sentence.replace(/\.?$/, ".")} ${next}`;

export const isNotFound = (error: unknown): boolean => isRecord(error) && (error.statusCode ?? error.status) === 404;
