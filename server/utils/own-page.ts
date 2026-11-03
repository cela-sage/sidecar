import { createError, getRequestHeader, getRequestHost, type H3Event } from "h3";
import { OwnHost } from "../../shared/utils/own-host.ts";

const is = (event: H3Event): boolean =>
  OwnHost.isPage({ host: getRequestHost(event), origin: getRequestHeader(event, "origin") });

const demand = (event: H3Event): void => {
  if (!is(event)) throw createError({ statusCode: 403, statusMessage: "Only the sidecar's own page can do this" });
};

export const OwnPage = { demand, is };
