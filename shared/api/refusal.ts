import { isRecord } from "../../lib/text.ts";

// The body's message first, because h3 strips anything outside ASCII from statusMessage.
export const failReason = (error: unknown): string | undefined => {
  if (!isRecord(error)) return undefined;
  const { data, statusMessage } = error;
  const body = isRecord(data) ? data : {};
  return [body.message, body.statusMessage, statusMessage].find(
    (said): said is string => typeof said === "string" && Boolean(said),
  );
};
