import { AgentShells } from "~~/server/utils/sessions/agent-shells";
import type { TaskRow } from "~~/shared/types/background";

export default defineEventHandler((event): Record<string, TaskRow[]> => {
  const { keys } = getQuery(event);
  return AgentShells.shellsOf(
    String(keys ?? "")
      .split(",")
      .filter(Boolean),
  );
});
