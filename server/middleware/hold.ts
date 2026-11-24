import { setTimeout } from "node:timers/promises";
import z from "zod";
import { isLiveRoot } from "~~/lib/sidecar/paths.ts";

const READS = new Set(["GET", "HEAD", "OPTIONS"]);

const holdMs = isLiveRoot() ? 0 : z.coerce.number().int().min(0).catch(0).parse(process.env.SIDECAR_HOLD_WRITES_MS);

export default defineEventHandler(async (event): Promise<void> => {
  if (holdMs && !READS.has(event.method)) await setTimeout(holdMs);
});
