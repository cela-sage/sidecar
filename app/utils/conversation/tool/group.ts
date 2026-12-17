import type { ConversationTurn } from "~/utils/conversation/turn/parse";

type Kind = "read" | "run" | "edit" | "task" | "other";

export type GroupItem =
  | { kind: "note" | "said"; key: string; turn: ConversationTurn }
  | { kind: "tools"; key: string; turns: ConversationTurn[] };

const WORDS: Record<Kind, { one: string; many: string; did: string }> = {
  read: { one: "file", many: "files", did: "read" },
  run: { one: "shell command", many: "shell commands", did: "ran" },
  edit: { one: "file", many: "files", did: "edited" },
  task: { one: "task", many: "tasks", did: "updated" },
  other: { one: "other tool", many: "other tools", did: "used" },
};

const TASK_TOOLS = ["TaskCreate", "TaskUpdate"];

const kindOf = ({ call, tool }: ConversationTurn): Kind => {
  if (call) return call.kind;
  return tool && TASK_TOOLS.includes(tool) ? "task" : "other";
};

const capitalised = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

const summaryOf = (turns: ConversationTurn[]): string => {
  const calls = turns.filter((turn) => turn.kind === "acting").map(kindOf);
  const parts = Object.entries(WORDS).flatMap(([kind, { one, many, did }]) => {
    const count = calls.filter((call) => call === kind).length;
    return count ? [`${did} ${count} ${count === 1 ? one : many}`] : [];
  });
  return capitalised(parts.join(", "));
};

const itemsOf = (turns: ConversationTurn[]): GroupItem[] => {
  const items: GroupItem[] = [];
  for (const [at, turn] of turns.entries()) {
    const key = `${turn.at}-${at}`;
    const last = items.at(-1);
    if (turn.kind !== "acting") items.push({ kind: turn.role === "assistant" ? "said" : "note", key, turn });
    else if (last?.kind === "tools") last.turns.push(turn);
    else items.push({ kind: "tools", key, turns: [turn] });
  }
  return items;
};

export const ToolGroup = { itemsOf, summaryOf };
