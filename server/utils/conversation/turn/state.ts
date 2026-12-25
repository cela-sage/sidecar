import z from "zod";
import type { RunningRow, TurnLive, TurnState } from "../../../../shared/types/board.ts";
import { Background } from "../process/background.ts";
import { Board } from "../../board/file.ts";
import { Worked } from "./work.ts";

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

const heardBy = new Map<string, Heard>();

const heard = (key: string, { spent, live, ended }: z.infer<typeof Post>): void => {
  const endedAt = ended ? Date.now() : heardBy.get(key)?.endedAt;
  heardBy.set(key, { spent, ...(live ? { live } : {}), ...(endedAt ? { endedAt } : {}) });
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
      ...(tokens ? { tokens } : {}),
    };
  });
};

const of = (key: string): TurnState => {
  const sessionId = Worked.sessionIdOf(key);
  const { spent = {}, live, endedAt } = heardBy.get(key) ?? {};
  const request = Worked.pullRequestOf(key);
  return {
    board: sessionId ? Board.of(sessionId) : [],
    running: withAgentFigures({ key, rows: Background.runningOf(key), spent }),
    usd: Worked.totalOf(key),
    ...(request ? { request } : {}),
    ...(live ? { live } : {}),
    ...(endedAt ? { endedAt } : {}),
  };
};

export const TurnStates = { heard, of, Post };
