import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { ClaudeDaemon } from "~~/server/utils/claude/daemon";
import { ClaudeIssues } from "~~/server/utils/issue/claude";
import { ClaudeRestarts } from "~~/server/utils/claude/restart";
import { ClaudeSetups } from "~~/server/utils/claude/setup";
import { ClaudeUpdate } from "~~/server/utils/claude/update";
import { Env } from "~~/lib/env.ts";

// A sweep is the live root's alone, but a test copy runs on this Mac's Claude Code too, so it looks for it by itself.
export default defineNitroPlugin((nitro) => {
  const check = (): void => {
    ClaudeUpdate.check().catch((error: unknown) => console.error("[claude] could not check the version", error));
  };

  const look = (): void => {
    ClaudeSetups.look().catch((error: unknown) => console.error("[claude] could not look for it", error));
  };

  check();
  const stops = [
    sweepEvery(Env.claude.checkMs, check),
    ClaudeIssues.sweep.start(),
    ClaudeRestarts.sweep.start(),
    ClaudeDaemon.keep(),
  ];
  const looking = setInterval(look, Env.claude.lookMs);
  nitro.hooks.hook("close", () => {
    clearInterval(looking);
    for (const stop of stops) stop();
  });
});
