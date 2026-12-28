import type { PullSeen } from "../types/pull.ts";
import { request } from "./request.ts";

export const pull = {
  view: (of: string): Promise<PullSeen> => request("/api/pulls", { query: { of } }),
};
