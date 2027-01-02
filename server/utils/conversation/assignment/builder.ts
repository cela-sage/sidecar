import { Refusal } from "../../../../lib/refusal.ts";
import type { Seat } from "../../../../shared/types/conversation/status.ts";
import { Projects } from "../../project/index.ts";
import { Allocations } from "../../team/allocations.ts";
import { Seating } from "../../team/seating.ts";
import { TaskCaller, type Caller } from "../../workstream/caller.ts";
import { Roles } from "../process/role.ts";

export interface RaiseAsked {
  me: string;
  model?: string;
  effort?: string;
}

const isBuilder = (agent?: string): boolean => !!agent && Roles.seatOf(agent) === "IC";

const demandStarter = (me: string): void => {
  if (!me || Seating.of(me)?.role !== "DL") return;
  throw new Refusal(
    "a Domain Lead starts no Individual Contributor: a ticket reaches its team through todo, and the team's Accountable Lead starts its own",
    2,
  );
};

const demandOneFolder = ({ project }: Seat): void => {
  const home = project ? Projects.find(project) : undefined;
  if (!home || home.folders.length < 2) return;
  throw new Refusal(
    `${home.name} has ${home.folders.length} folders, so say in \`cwd\` which one the job changes: ${home.folders.join(" or ")}`,
    2,
  );
};

const raiserOf = ({ me, model, effort }: RaiseAsked): Caller => {
  if (model || effort)
    throw new Refusal("`raised` sets the model and the effort, so it takes no `model` or `effort`", 2);
  const caller = TaskCaller.of(me);
  Allocations.demand(caller);
  return caller;
};

export const Builders = { demandOneFolder, demandStarter, is: isBuilder, raiserOf };
