import type { RateLimit, SessionUsage } from "~~/shared/types/usage";
import { request, route } from "./request.ts";

export const usage = {
  /** What a conversation spends, with its breakdown when the breakdown is on screen. */
  of: async (key: string, { hasBreakdown = false } = {}): Promise<SessionUsage | undefined> => {
    const query = hasBreakdown ? { breakdown: 1 } : {};
    return (await request<{ usage?: SessionUsage }>(route`/api/sessions/${key}/usage`, { query })).usage;
  },
  plan: async ({ isFresh = false } = {}): Promise<RateLimit[]> => {
    const query = isFresh ? { fresh: 1 } : {};
    return (await request<{ rateLimits: RateLimit[] }>("/api/usage", { query })).rateLimits;
  },
};
