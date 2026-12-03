import z from "zod";
import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { ClaudeRestarts } from "~~/server/utils/claude/restart";
import { ClaudeUpdate } from "~~/server/utils/claude/update";

const interval = (name: string, fallback: number): number =>
  z.coerce.number().positive().catch(fallback).parse(process.env[name]);

export default defineNitroPlugin((nitro) => {
  const check = (): void => {
    ClaudeUpdate.check().catch((error: unknown) => console.error("[claude] could not check the version", error));
  };
  const sweep = (): void => {
    ClaudeRestarts.sweep().catch((error: unknown) => console.error("[claude] could not sweep for restarts", error));
  };

  check();
  const stops = [
    sweepEvery(interval("SIDECAR_CLAUDE_CHECK_MS", 60 * 60_000), check),
    sweepEvery(interval("SIDECAR_CLAUDE_SWEEP_MS", 5000), sweep),
  ];
  nitro.hooks.hook("close", () => {
    for (const stop of stops) stop();
  });
});
