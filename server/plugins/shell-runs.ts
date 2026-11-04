import { ShellRuns } from "~~/server/utils/shell/runs";

export default defineNitroPlugin(() => {
  ShellRuns.recover();
});
