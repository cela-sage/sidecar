import { AgentShells } from "~~/server/utils/conversation/process/agent-shell";
import type { TaskRow } from "~~/shared/types/conversation/background";

export default defineEventHandler((event): Record<string, TaskRow[]> => {
  const { keys } = getQuery(event);
  return AgentShells.shellsOf(
    String(keys ?? "")
      .split(",")
      .filter(Boolean),
  );
});
