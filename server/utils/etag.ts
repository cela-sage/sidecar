import { createHash } from "node:crypto";
import { handleCacheHeaders, setResponseHeader, type H3Event } from "h3";

const json = (event: H3Event, value: unknown): string | undefined => {
  const body = JSON.stringify(value);
  const etag = `"${createHash("sha1").update(body).digest("base64url")}"`;
  if (handleCacheHeaders(event, { etag, cacheControls: ["no-cache"] })) return undefined;
  setResponseHeader(event, "content-type", "application/json");
  return body;
};

export const Etag = { json };
