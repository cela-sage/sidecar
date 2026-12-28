import type { RateLimit } from "../../../shared/types/usage.ts";

const SAME_END_MS = 30 * 60_000;

// Two readings of one limit can name its end a few seconds apart.
const isSame = (was: RateLimit, now: RateLimit): boolean =>
  Math.abs(Date.parse(was.resetsAt ?? "") - Date.parse(now.resetsAt ?? "")) < SAME_END_MS;

// A limit only fills up until it resets, and an agent's reply tells how full it was when the reply began.
const isBehind = (was: RateLimit, now: RateLimit): boolean => isSame(was, now) && now.percentUsed < was.percentUsed;

export const LimitWindow = { isBehind, isSame };
