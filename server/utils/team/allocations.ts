import { Refusal } from "../../../lib/refusal.ts";
import { SidecarConfig } from "../../../lib/config.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import * as Events from "../../db/events.ts";
import { Moves } from "../conversation/list/move.ts";
import { UsageStore } from "../usage/store.ts";
import { type Allocation, Seats } from "./seats.ts";
import type { Caller } from "../workstream/caller.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskHistory } from "../workstream/history.ts";
import { Count } from "../../../shared/utils/count.ts";

export interface AllocateInput {
  given: string;
  caller: Caller;
  key: string;
  tokens: number;
}

const demand = ({ who }: Caller): void => {
  if (who === "AL" || who === "DL" || who === "YOU") return;
  throw new Refusal(`only the Accountable Lead, the Domain Lead or ${SidecarConfig.user()} sets an allocation`, 2);
};

/** Moves the line a conversation compacts at, in the middle of its turn too, since what answers its figures is that line. */
const give = (allocation: Allocation): void => {
  Seats.allocate(allocation);
  UsageStore.askAgain(allocation.key);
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
      `an allocation is between ${Count.whole(floor)} and ${Count.whole(ceiling)}, and this asks for ${Count.whole(tokens)}`,
      2,
    );
  give({ key, tokens, slug: file.slug });
  TaskHistory.append(file.slug, {
    at: new Date().toISOString(),
    who: caller.who,
    ...filled({ from: caller.from }),
    kind: "allocate",
    key,
    tokens,
  });
  Events.publish({ topic: "task.changed", data: { slug: file.slug, state: file.task.state } });
  return file;
};

export const Allocations = { demand, give, set };
