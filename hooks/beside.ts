import type { ToolCallResult } from "claude-code";

/** A call's result with words of Sidecar's beside it, which the agent reads and the user never sees. */
export const beside = (done: ToolCallResult, text: string): ToolCallResult => {
  if (typeof done.deny === "string") return { deny: `${done.deny}\n\n${text}` };
  return { ...done, context: [...(done.context ?? []), text] };
};
