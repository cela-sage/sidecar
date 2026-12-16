import { Refusal } from "../../../lib/refusal.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import * as Events from "../../db/events.ts";
import { Moves } from "../conversation/list/move.ts";
import { Seats } from "./seats.ts";
import type { Caller } from "../workstream/caller.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskHistory } from "../workstream/history.ts";

export interface AllocateInput {
  given: string;
  caller: Caller;
  key: string;
  tokens: number;
}

const kilo = (tokens: number): string => `${Math.round(tokens / 1000)}k`;

const demand = ({ who }: Caller): void => {
  if (who === "AL" || who === "DL" || who === "YOU") return;
  throw new Refusal(`only the Accountable Lead, the Domain Lead or ${SidecarConfig.user()} sets an allocation`, 2);
};

const set = ({ given, caller, key: asked, tokens }: AllocateInput): TaskFile => {
  demand(caller);
  const file = TaskFiles.open(given);
  const key = Moves.latest(asked);
  if (Seats.of(key) !== "IC")
    throw new Refusal(`${key} is not an Individual Contributor, so it takes no allocation`, 2);
  const floor = Seats.termsOf("IC", Seats.teamOf(key)).line ?? 0;
  const ceiling = Math.max(Seats.ceiling(), floor);
  if (tokens < floor || tokens > ceiling)
    throw new Refusal(
      `an allocation is between ${kilo(floor)} and ${kilo(ceiling)}, and this asks for ${kilo(tokens)}`,
      2,
    );
  Seats.allocate({ key, tokens, slug: file.slug });
  TaskHistory.append(file.slug, {
    at: new Date().toISOString(),
    who: caller.who,
    ...(caller.from ? { from: caller.from } : {}),
    kind: "allocate",
    key,
    tokens,
  });
  Events.publish({ topic: "task.changed", data: { slug: file.slug, state: file.task.state } });
  return file;
};

export const Allocations = { demand, set };
