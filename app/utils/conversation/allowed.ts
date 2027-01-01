import type { ConversationTurn } from "~/utils/conversation/turn/parse";

const commandOf = ({ call }: ConversationTurn): string | undefined => (call?.kind === "run" ? call.command : undefined);

/** The user's yes is saved with the command alone, so what it was for comes from the call that was stopped, or its retry. */
const aimOf = (allowed: ConversationTurn, stream: ConversationTurn[]): string | undefined => {
  const command = commandOf(allowed);
  if (!command) return undefined;
  const told = stream.filter(
    (turn) => turn.kind === "acting" && !!turn.arg && turn.arg !== allowed.arg && commandOf(turn) === command,
  );
  return (told.findLast(({ at }) => at <= allowed.at) ?? told[0])?.arg;
};

export const AllowedCalls = { aimOf };
