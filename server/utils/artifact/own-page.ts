import { createError, getRequestHeader, getRequestHost, type H3Event } from "h3";
import { Desktop } from "../../../lib/desktop.ts";
import { OwnHost } from "../../../shared/utils/own-host.ts";
import { DesktopToken } from "../desktop.ts";

export interface OwnPageRequest {
  host: string;
  origin?: string;
  token?: string;
}

export type OwnPageVerdict = "page" | "stale" | "other";

// The socket's from_plugin, which the mod reads at session.receive to tell the page's words from a relay or a server note with the same marker.
const ORIGIN = "sidecar-page";

// The Origin tells Sidecar's page from a web artifact, and the token only the signed app holds tells the app from a curl that copied the Origin.
const verdictOf = ({ host, origin, token }: OwnPageRequest): OwnPageVerdict => {
  if (!OwnHost.isPage({ host, origin })) return "other";
  const verdicts = { none: "other", proven: "page", stale: "stale" } as const satisfies Record<string, OwnPageVerdict>;
  return verdicts[DesktopToken.proofOf(token)];
};

// A stale token is the app's own after a server restart, so it stops the request before anything runs and the page sends it once more.
const is = (event: H3Event): boolean => {
  const verdict = verdictOf({
    host: getRequestHost(event),
    origin: getRequestHeader(event, "origin"),
    token: getRequestHeader(event, Desktop.hello.header),
  });
  if (verdict === "stale")
    throw createError({ statusCode: 401, statusMessage: "Sidecar's server restarted, so the app says hello again" });
  return verdict === "page";
};

const demand = (event: H3Event): void => {
  if (!is(event)) throw createError({ statusCode: 403, statusMessage: "Only the signed Sidecar can do this" });
};

const sending = (event: H3Event): { fromPlugin: string } | { isMarked: false } =>
  is(event) ? { fromPlugin: ORIGIN } : { isMarked: false };

export const OwnPage = { demand, is, ORIGIN, sending, verdictOf };
