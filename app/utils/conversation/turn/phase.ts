import type { Agent } from "@cela/design";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import { Plain } from "~~/shared/utils/plain";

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

const VERB: Record<string, string> = {
  Read: "Reading",
  WebFetch: "Reading",
  Write: "Writing",
  Edit: "Editing",
  NotebookEdit: "Editing",
  Grep: "Searching for",
  Glob: "Looking for",
  WebSearch: "Searching the web for",
  AskUserQuestion: "Asking you",
  Agent: "Handing off",
  Task: "Handing off",
  Workflow: "Running a workflow",
  Skill: "Loading the skill",
};

const actingOf = (tool: string, arg?: string): string => {
  if (tool === "ToolSearch") return "Searching the tools";
  if (tool.startsWith("mcp__")) return ToolRows.wordsOf(tool);
  const verb = VERB[tool];
  if (!verb) return arg ?? tool;
  return arg ? `${verb} ${arg}` : verb;
};

export const phaseOf = ({ turn, awaiting }: Doing): string => {
  if (awaiting) return "Reading your message";
  return turn?.kind === "thinking" ? "Thinking" : "Working";
};

export const stepOf = ({ turn, awaiting }: Doing): string | undefined => {
  if (awaiting) return "Reading your message";
  if (!turn) return undefined;
  if (turn.kind === "thinking") return "Thinking";
  if (turn.kind === "acting" && turn.tool) return actingOf(turn.tool, turn.arg);
  return undefined;
};

const SENTENCE_CHARS = 16;

/** The sentence the thinking has got to, or the one before while it has barely begun. */
export const thoughtOf = (text: string): string => {
  const sentences = Plain.of(text).split(/(?<=[.!?])\s+/);
  const newest = sentences.at(-1) ?? "";
  return newest.length < SENTENCE_CHARS ? (sentences.at(-2) ?? newest) : newest;
};
