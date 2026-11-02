import { OwnHost } from "~~/shared/utils/own-host";

// A page on a name rebound to this machine asks same-origin and sends no Origin, so only its Host gives it away.
export default defineEventHandler((event): Promise<void> | undefined => {
  if (!OwnHost.isHost(getRequestHost(event)))
    throw createError({ statusCode: 403, statusMessage: "the sidecar answers only on its own hosts" });
  const url = getRequestURL(event);
  // A site opens on a subdomain of the sidecar's host, and one under plain localhost is cross-site to it, so no login sticks.
  if (url.hostname !== "localhost" || getRequestHeader(event, "sec-fetch-dest") !== "document") return;
  return sendRedirect(event, `${url.protocol}//sidecar.localhost:${url.port}${url.pathname}${url.search}`, 302);
});
