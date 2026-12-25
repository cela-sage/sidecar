import { setTimeout } from "node:timers/promises";
import { isLiveRoot } from "~~/lib/sidecar/paths.ts";
import { Env } from "~~/lib/env.ts";

const READS = new Set(["GET", "HEAD", "OPTIONS"]);

const holdMs = isLiveRoot() ? 0 : Env.server.holdWritesMs;

export default defineEventHandler(async (event): Promise<void> => {
  if (holdMs && !READS.has(event.method)) await setTimeout(holdMs);
});
