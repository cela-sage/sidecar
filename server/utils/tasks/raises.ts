import type { LaneRaised } from "../../../shared/types/workstream/lane.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { TaskFile } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import * as Events from "../../db/events.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { Efforts } from "../team/efforts.ts";
import { Seats } from "../team/seats.ts";
import { Allocations } from "../team/allocations.ts";
import type { Caller } from "../workstream/caller.ts";
import { DismissTargets } from "./dismissal/targets.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskHistory } from "../workstream/history.ts";

export interface RaiseRecord {
  file: TaskFile;
  caller: Caller;
  key: string;
  team?: string;
}

const record = ({ file, caller, key, team }: RaiseRecord): void => {
  const { model, effort, line } = Seats.raised(team);
  Allocations.give({ key, tokens: line, slug: file.slug, isRaised: true });
  TaskHistory.append(file.slug, {
    at: new Date().toISOString(),
    who: caller.who,
    ...filled({ from: caller.from }),
    kind: "raise",
    key,
    model,
    effort,
    tokens: line,
  });
  Events.publish({ topic: "task.changed", data: { slug: file.slug, state: file.task.state } });
};

export interface RaiseInput {
  given: string;
  caller: Caller;
  target: string;
}

// The model switch is the control message the page's picker sends, reached here behind the lane's caller check.
const raise = async ({ given, caller, target }: RaiseInput): Promise<LaneRaised> => {
  Allocations.demand(caller);
  const file = TaskFiles.open(given);
  const { key } = DismissTargets.agentOf(target, file.task.project);
  if (Seats.of(key) !== "IC")
    throw new Refusal(`${key} is not an Individual Contributor, so it has no seat to raise`, 2);
  const team = Seats.teamOf(key);
  const terms = Seats.raised(team);
  const raised = { file, key, ...terms };
  if (Seats.isRaised(key)) return { ...raised, outcome: "already" };
  const switched = await deliver({ key, text: JSON.stringify({ do: "model", model: terms.model }) });
  if (!switched.delivered)
    throw new Refusal(`${key} took no model switch, because ${switched.reason}, so nothing changed`, 2);
  await Efforts.raise(key, terms.effort);
  record({ file, caller, key, ...filled({ team }) });
  const told = await deliver({ key, text: Seats.toldRaised(terms) });
  return { ...raised, outcome: told.delivered ? "raised" : "untold" };
};

export const Raises = { raise, record };
