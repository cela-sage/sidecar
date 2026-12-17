import type { Fault, NotSent, StoppedCause } from "../../types/conversation/stopped.ts";

const PREFIX = /^API Error:\s*/;

// `error: unknown` stays out, with no matching on text, because it mixes a dropped socket with the content filter.
const causeOf = ({ error, apiError }: Record<string, unknown>, words: string): StoppedCause => {
  if (apiError === "connection_failed" || error === "server_error") return "connection";
  if (error === "authentication_failed") return "login";
  if (error === "rate_limit") return "limit";
  if (error === "billing_error") return "credit";
  if (error === "model_not_found") return "model";
  if (error === "invalid_request") return /too long/i.test(words) ? "toolong" : "filter";
  return "other";
};

const faultOf = (entry: Record<string, unknown>, words: string): Fault => ({ cause: causeOf(entry, words), words });

const shortOf = (words: string): string => {
  const plain = words.replace(PREFIX, "").trim();
  const end = plain.search(/\.(\s|$)/);
  return end < 0 ? plain : plain.slice(0, end);
};

const NOT_SENT: Record<NotSent, string> = {
  working: "Working again, so not sent",
  offline: "Offline, so not sent",
  moved: "It moved on, so not sent",
  failed: "It didn't arrive",
};

export const Faults = { NOT_SENT, faultOf, shortOf };
