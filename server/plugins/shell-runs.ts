import { ShellRuns } from "~~/server/utils/shell/runs";

export default defineNitroPlugin((nitro) => {
  ShellRuns.recover();
  nitro.hooks.hook("close", ShellRuns.end);
});
