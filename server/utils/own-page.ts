import { createError, getRequestHeader, getRequestHost, type H3Event } from "h3";
import { OwnHost } from "../../shared/utils/own-host.ts";

// The socket's from_plugin, which the mod reads at session.receive to tell the page's words from a relay or a server note with the same marker.
const ORIGIN = "sidecar-page";

const is = (event: H3Event): boolean =>
  OwnHost.isPage({ host: getRequestHost(event), origin: getRequestHeader(event, "origin") });

const demand = (event: H3Event): void => {
  if (!is(event)) throw createError({ statusCode: 403, statusMessage: "Only the sidecar's own page can do this" });
};

const sending = (event: H3Event): { fromPlugin: string } | { isMarked: false } =>
  is(event) ? { fromPlugin: ORIGIN } : { isMarked: false };

export const OwnPage = { demand, is, ORIGIN, sending };
