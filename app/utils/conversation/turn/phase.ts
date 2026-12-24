import type { Agent } from "@cela/design";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";

export type MascotState = "idle" | "thinking" | "coding" | "investigating" | "running" | "waiting" | "asleep";

export const MASCOT_STATE: Record<MascotState, Agent.State> = {
  asleep: "idle",
  coding: "working",
  idle: "idle",
  investigating: "working",
  running: "working",
  thinking: "thinking",
  waiting: "needs",
};

const WRITE = new Set(["Write", "Edit", "NotebookEdit"]);
const OFFLOAD = new Set(["Agent", "Task", "Workflow"]);

export interface Doing {
  /** The newest assistant block of any kind, not only tool calls. */
  turn?: ConversationTurn;
  /** Asked, nothing back yet. */
  awaiting?: boolean;
  wrote?: boolean;
  /** The open call is genuinely long-running: backgrounded, or outstanding past the threshold. */
  long?: boolean;
}

export const doingOf = ({ turn, awaiting, wrote, long }: Doing): MascotState => {
  if (awaiting) return "thinking";
  if (!turn) return "idle";
  const tool = turn.kind === "acting" ? turn.tool : undefined;
  if (!tool) return "thinking";

  if (tool.startsWith("mcp__") || OFFLOAD.has(tool)) return "running";
  if (tool === "Bash" && long) return "running";
  if (WRITE.has(tool)) return "coding";
  if (wrote) return "coding";
  return "investigating";
};

export const wroteIn = (turn?: ConversationTurn): boolean => {
  return turn?.kind === "acting" && !!turn.tool && WRITE.has(turn.tool);
};
