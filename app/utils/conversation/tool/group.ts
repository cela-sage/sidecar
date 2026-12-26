import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import { capital } from "../../text/label.ts";
import { plural } from "../../../../shared/utils/text.ts";

type Kind = "read" | "run" | "edit" | "other";

export type GroupItem =
  | { kind: "note" | "said"; key: string; turn: ConversationTurn }
  | { kind: "tools"; key: string; turns: ConversationTurn[] };

const WORDS: Record<Kind, { did: string; what: string }> = {
  read: { did: "read", what: "file" },
  run: { did: "ran", what: "shell command" },
  edit: { did: "edited", what: "file" },
  other: { did: "used", what: "other tool" },
};

const kindOf = ({ call }: ConversationTurn): Kind => call?.kind ?? "other";

const summaryOf = (turns: ConversationTurn[]): string => {
  const calls = turns.filter((turn) => turn.kind === "acting").map(kindOf);
  const parts = Object.entries(WORDS).flatMap(([kind, { did, what }]) => {
    const count = calls.filter((call) => call === kind).length;
    return count ? [`${did} ${plural(count, what)}`] : [];
  });
  return capital(parts.join(", "));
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
