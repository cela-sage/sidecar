import type { SessionUsage } from "../types/usage.ts";
import { request, route } from "./request.ts";

export const usage = {
  looked: (): Promise<void> => request("/api/usage/looked", { method: "POST" }),
  of: async (key: string, { hasBreakdown = false } = {}): Promise<SessionUsage | undefined> => {
    const query = hasBreakdown ? { breakdown: 1 } : {};
    return (await request<{ usage?: SessionUsage }>(route`/api/sessions/${key}/usage`, { query })).usage;
  },
};
