import type { StopAllReach, StoppedAll } from "../types/conversation/status.ts";
import { request } from "./request.ts";

export const agent = {
  /** The agents a stop of every agent would end. */
  online: (signal?: AbortSignal): Promise<StopAllReach> => request("/api/sessions/stop-all", { signal }),
  stopAll: (signal?: AbortSignal): Promise<StoppedAll> => request("/api/sessions/stop-all", { method: "POST", signal }),
};
