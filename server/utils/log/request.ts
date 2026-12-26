import { getRequestHeader, type H3Event, setResponseHeader } from "h3";
import { Desktop } from "../../../lib/desktop.ts";
import { Log, LogFault } from "../../../lib/log/index.ts";
import { CliSecret } from "../../../lib/sidecar/secret.ts";
import type { RefusedFact } from "../../../shared/types/log.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { LogRoute } from "../../../shared/utils/log.ts";
import { isKey } from "../conversation/list/paths.ts";

const SLOW_MS = 1000;
// Asks that stay open until something happens, so how long they take says nothing.
const WAITING = new Set(["/api/cli/hook/permission", "/api/questions/:ref/answer"]);
const STREAM = /event-stream|ndjson/;

const faults = new WeakMap<H3Event, Pick<RefusedFact, "place" | "says" | "trail">>();

const routeOf = ({ context }: H3Event): string | undefined => {
  const path = context.matchedRoute?.path;
  return path?.startsWith("/api/") ? path : undefined;
};

const askerOf = (event: H3Event): RefusedFact["by"] => {
  if (getRequestHeader(event, CliSecret.HEADER)) return "cli";
  return getRequestHeader(event, Desktop.hello.header) ? "window" : undefined;
};

// A GET that finds nothing is an answer, such as a page asked for before it was written.
const isRefused = ({ method, node }: H3Event): boolean => {
  const { statusCode } = node.res;
  return statusCode >= 400 && !(statusCode === 404 && (method === "GET" || method === "HEAD"));
};

const over = (event: H3Event, ms: number): void => {
  const { res } = event.node;
  const route = routeOf(event);
  if (route === LogRoute.PATH && !isRefused(event)) return;
  const key = event.context.params?.key ?? "";
  const by = askerOf(event);
  const asked = { ...(isKey(key) ? { key } : {}), ...(route ? { ask: `${event.method} ${route}` } : {}) };
  if (isRefused(event))
    Log.note({ kind: "refused", ...asked, status: res.statusCode, ...filled({ by }), ...faults.get(event) });
  const isStream = STREAM.test(String(res.getHeader("content-type") ?? ""));
  if (ms < SLOW_MS || !route || isStream || WAITING.has(route)) return;
  Log.note({ kind: "slow", what: "request", name: asked.ask, ms: Math.round(ms), ...(isKey(key) ? { key } : {}) });
};

const begin = (event: H3Event): void => {
  const from = performance.now();
  event.node.res.once("close", () => over(event, performance.now() - from));
};

/** The window hears which route refused it, since the address it asked can hold a name. */
const failed = (error: Error, event?: H3Event): void => {
  if (!event) return;
  const { place, says, trail } = LogFault.of(error);
  faults.set(event, filled({ says, place, trail }));
  const route = routeOf(event);
  if (route && !event.node.res.headersSent) setResponseHeader(event, LogRoute.HEADER, route);
};

export const RequestLog = { begin, failed };
