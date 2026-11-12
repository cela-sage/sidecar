import { isObject } from "~~/lib/text";
export const failReason = (error: unknown): string | undefined => {
  if (!isObject(error)) return undefined;
  const { data, statusMessage } = error as { data?: unknown; statusMessage?: unknown };
  const body = isObject(data) ? (data as { message?: unknown; statusMessage?: unknown }) : {};
  // The body's message first, because h3 strips anything outside ASCII from statusMessage.
  return [body.message, body.statusMessage, statusMessage].find(
    (said): said is string => typeof said === "string" && Boolean(said),
  );
};
