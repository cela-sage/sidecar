import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { ClaudeRestarts } from "~~/server/utils/claude/restart";
import { ClaudeUpdate } from "~~/server/utils/claude/update";
import { Env } from "~~/lib/env.ts";

export default defineNitroPlugin((nitro) => {
  const check = (): void => {
    ClaudeUpdate.check().catch((error: unknown) => console.error("[claude] could not check the version", error));
  };
  const sweep = (): void => {
    ClaudeRestarts.sweep().catch((error: unknown) => console.error("[claude] could not sweep for restarts", error));
  };

  check();
  const stops = [sweepEvery(Env.claude.checkMs, check), sweepEvery(Env.claude.sweepMs, sweep)];
  nitro.hooks.hook("close", () => {
    for (const stop of stops) stop();
  });
});
