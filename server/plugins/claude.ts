import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { ClaudeDaemon } from "~~/server/utils/claude/daemon";
import { ClaudeIssues } from "~~/server/utils/issue/claude";
import { ClaudeRestarts } from "~~/server/utils/claude/restart";
import { ClaudeSetups } from "~~/server/utils/claude/setup";
import { ClaudeUpdate } from "~~/server/utils/claude/update";
import { ProgramNews } from "~~/server/utils/event/news/program";
import { Env } from "~~/lib/env.ts";

export default defineNitroPlugin((nitro) => {
  const check = (): void => {
    ClaudeUpdate.check().catch((error: unknown) => console.error("[claude] could not check the version", error));
  };

  check();
  const stops = [
    sweepEvery(Env.claude.checkMs, check),
    ClaudeIssues.sweep.start(),
    ProgramNews.keep(),
    ClaudeRestarts.sweep.start(),
    ClaudeSetups.sweep.start(),
    ClaudeDaemon.keep(),
  ];
  nitro.hooks.hook("close", () => {
    for (const stop of stops) stop();
  });
});
