import { UsageStore } from "~~/server/utils/usage/store";
import type { RateLimit } from "~~/shared/types/usage";

export default defineEventHandler((): { rateLimits: RateLimit[] } => ({ rateLimits: UsageStore.plan() }));
