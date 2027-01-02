import { uniqBy } from "es-toolkit";
import { Refusal } from "../../../../lib/refusal.ts";
import { Seating } from "../../team/seating.ts";
import { liveSessions } from "../list/index.ts";
import { Moves } from "../list/move.ts";
import { isKey } from "../list/paths.ts";

export interface Named {
  key: string;
  name?: string;
  project?: string;
}

const around = (me: string): [near: Named[], everyone: Named[]] => {
  const everyone = liveSessions().map(({ agent, key, seat }) => ({ key, name: agent?.name, project: seat.project }));
  const mine = Seating.of(me)?.project;
  return [everyone.filter(({ project }) => project === mine), everyone];
};

/** Whom a typed word means: the agent with that key, or else those who share that name in the first list that has it. */
const find = (typed: string, ...lists: Named[][]): Named[] => {
  const word = typed.replace(/^@/, "").toLowerCase();
  if (isKey(word)) return [{ key: Moves.latest(word) }];
  const called = (list: Named[]): Named[] =>
    uniqBy(
      list.filter(({ name }) => name?.toLowerCase() === word),
      ({ key }) => key,
    );
  return lists.map(called).find((found) => found.length) ?? [];
};

const keyOf = (typed: string, ...lists: Named[][]): string | undefined => {
  const [one, ...more] = find(typed, ...lists);
  if (one && more.length)
    throw new Refusal(`${typed} names ${[one, ...more].map(({ key }) => key).join(" and ")}, so give its key`, 2);
  return one?.key;
};

export const AgentNames = { around, find, keyOf };
