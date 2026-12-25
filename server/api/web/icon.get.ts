import z from "zod";
import { route } from "~~/server/utils/route";
import { siteIcon } from "~~/server/utils/web/icon";

const Query = z.object({ origin: z.url({ protocol: /^https?$/ }).transform((address) => new URL(address).origin) });

// Served from Sidecar's own origin, so an SVG opened directly must not run its scripts here.
export default route({ query: Query }, async ({ query: { origin }, event }): Promise<Uint8Array> => {
  const icon = await siteIcon({ origin, userAgent: getRequestHeader(event, "user-agent") });
  if (!icon) throw createError({ statusCode: 404, statusMessage: `no icon found on ${origin}` });
  setResponseHeaders(event, {
    "cache-control": "max-age=86400",
    "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    "content-type": icon.type,
    "x-content-type-options": "nosniff",
  });
  return icon.body;
});
