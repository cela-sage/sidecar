import { OwnHost } from "~~/shared/utils/own-host";

// event.path is the decoded path the router matches, so /%61pi/spawn is caught here too, which the raw URL would miss.
export default defineEventHandler((event): string | undefined => {
  if (!/^\/+api\//.test(event.path)) return;
  const origin = getRequestHeader(event, "origin");
  const site = getRequestHeader(event, "sec-fetch-site");
  if (!OwnHost.allows({ host: getRequestHost(event), origin, site }))
    throw createError({ statusCode: 403, statusMessage: "only the sidecar's own pages can reach its API" });

  if (origin)
    setResponseHeaders(event, {
      "Access-Control-Allow-Headers": "content-type, last-event-id",
      "Access-Control-Allow-Origin": origin,
      Vary: "Origin",
    });

  if (getMethod(event) === "OPTIONS") return "";
});
