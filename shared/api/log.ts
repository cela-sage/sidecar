import type { WindowEntry } from "../types/log.ts";
import { LogRoute } from "../utils/log.ts";
import { request } from "./request.ts";

export const log = {
  /** Tells what the window saw. */
  tell: (entries: WindowEntry[]): Promise<void> =>
    request(LogRoute.PATH, { body: entries, keepalive: true, method: "POST" }),
};
