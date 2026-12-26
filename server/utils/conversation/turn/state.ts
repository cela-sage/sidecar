import { EventEmitter } from "node:events";
import { debounce, isEqual } from "es-toolkit";
import z from "zod";
import type { RunningRow, TurnLive, TurnState } from "../../../../shared/types/board.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Background } from "../process/background.ts";
import { Board } from "../../board/file.ts";
import { isKey } from "../list/paths.ts";
import { Worked } from "../worked/turns.ts";

const Post = z.object({
  spent: z.record(z.string(), z.number()).default({}),
  live: z.object({ startedAt: z.number(), own: z.number(), agents: z.number(), agentTokens: z.number() }).optional(),
  ended: z.literal(true).optional(),
});

interface Heard {
  spent: Record<string, number>;
  live?: TurnLive;
  endedAt?: number;
}

// The transcript has the last rows of a turn a moment after the mod told of them, and what a turn cost is read from there.
const LATE_MS = 1500;

const heardBy = new Map<string, Heard>();
const stirs = new EventEmitter<{ stirred: [string] }>().setMaxListeners(0);

/** Says that something in the state of a conversation's turn may have moved. */
const stir = (key: string): void => void stirs.emit("stirred", key);

const heard = (key: string, { spent, live, ended }: z.infer<typeof Post>): void => {
  const endedAt = ended ? Date.now() : heardBy.get(key)?.endedAt;
  heardBy.set(key, { spent, ...filled({ live, endedAt }) });
  stir(key);
};

export interface TurnFiguresOptions {
  key: string;
  rows: RunningRow[];
  spent: Record<string, number>;
}

const withAgentFigures = ({ key, rows, spent }: TurnFiguresOptions): RunningRow[] => {
  if (!rows.some((row) => row.kind === "agent")) return rows;
  const written = Worked.spentBy(key);
  return rows.map((row) => {
    if (row.kind !== "agent") return row;
    const { agentType, description } = Worked.metaOf(key, row.id);
    const tokens = Math.max(spent[row.id] ?? 0, written.get(row.id) ?? 0);
    return {
      ...row,
      name: [agentType, description ?? row.name].filter(Boolean).join(" · "),
      ...filled({ tokens }),
    };
  });
};

const of = (key: string): TurnState => {
  if (!isKey(key)) return { board: [], running: [], usd: 0 };
  const sessionId = Worked.sessionIdOf(key);
  const { spent = {}, live, endedAt } = heardBy.get(key) ?? {};
  const request = Worked.pullRequestOf(key);
  return {
    board: sessionId ? Board.of(sessionId) : [],
    running: withAgentFigures({ key, rows: Background.runningOf(key), spent }),
    usd: Worked.totalOf(key),
    ...filled({ request, live, endedAt }),
  };
};

/** Hands over the state as it is and then each time it moves, and answers with how to stop. */
const follow = (key: string, moved: (state: TurnState) => void): (() => void) => {
  let told: TurnState | undefined;
  const look = (): void => {
    const now = of(key);
    if (isEqual(told, now)) return;
    told = now;
    moved(now);
  };
  const lookLate = debounce(look, LATE_MS);
  const onStirred = (stirred: string): void => {
    if (stirred !== key) return;
    look();
    lookLate();
  };
  look();
  stirs.on("stirred", onStirred);
  return () => {
    stirs.off("stirred", onStirred);
    lookLate.cancel();
  };
};

export const TurnStates = { follow, heard, of, Post, stir };
