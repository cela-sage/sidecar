import type { ConversationTurn } from "~/utils/conversation-turn";

type Kind = "read" | "run" | "edit" | "task" | "other";

export type GroupItem =
  | { kind: "say" | "note"; key: string; turn: ConversationTurn }
  | { kind: "tools"; key: string; turns: ConversationTurn[] };

export interface GroupNow {
  text: string;
  isSay: boolean;
}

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
  const parts = (Object.keys(WORDS) as Kind[]).flatMap((kind) => {
    const count = calls.filter((one) => one === kind).length;
    const { one, many, did } = WORDS[kind];
    return count ? [`${did} ${count} ${count === 1 ? one : many}`] : [];
  });
  return capitalised(parts.join(", "));
};

const nowOf = (turns: ConversationTurn[]): GroupNow | undefined => {
  const last = turns.at(-1);
  if (!last || last.kind === "note") return undefined;
  if (last.kind === "narration") return { text: last.text, isSay: true };
  const { call } = last;
  if (call?.kind === "read") return { text: `Reading ${ToolRows.nameOf(call.path)}`, isSay: false };
  if (call?.kind === "edit") return { text: `Editing ${ToolRows.nameOf(call.path)}`, isSay: false };
  if (call?.kind === "run") return { text: last.arg ?? call.command.split("\n")[0] ?? call.command, isSay: false };
  if (kindOf(last) === "task") return { text: "Updating the board", isSay: false };
  return { text: (last.tool ?? "Tool").replace(/^mcp__[^_]+__/, ""), isSay: false };
};

const itemsOf = (turns: ConversationTurn[]): GroupItem[] => {
  const items: GroupItem[] = [];
  for (const [at, turn] of turns.entries()) {
    const key = `${turn.at}-${at}`;
    const last = items.at(-1);
    if (turn.kind !== "acting") items.push({ kind: turn.kind === "note" ? "note" : "say", key, turn });
    else if (last?.kind === "tools") last.turns.push(turn);
    else items.push({ kind: "tools", key, turns: [turn] });
  }
  return items;
};

export const ToolGroup = { itemsOf, nowOf, summaryOf };
