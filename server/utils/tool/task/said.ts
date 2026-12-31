import { SidecarConfig } from "../../../../lib/config.ts";
import type {
  LaneAsked,
  LaneCreated,
  LaneDecided,
  LaneJudged,
  LaneRaised,
  LaneWithdrawn,
  RaiseOutcome,
} from "../../../../shared/types/workstream/lane.ts";
import type { TicketCard } from "../../../../shared/types/ticket.ts";
import type { TaskFile } from "../../../../shared/types/workstream/state.ts";
import { Count } from "../../../../shared/utils/count.ts";
import { TaskShown } from "./shown.ts";
import { TaskTesting } from "./testing.ts";

const PASSED_ON = "the Project Lead has it now, so pass nothing on";

const toldOf = ({ told, asker }: LaneDecided): string =>
  told ? `told ${asker}` : `${asker ?? "the conversation that asked"} isn't running, so it reads this in the history`;

const settled = (decided: LaneDecided): string =>
  `settled: ${decided.text}\n${decided.file.slug} is ${decided.file.task.state}, and ${toldOf(decided)}`;

const judged = ({ file, isPassedOn, settled: answer }: LaneJudged): string =>
  answer
    ? settled(answer)
    : `your verdict is on ${file.slug}, and ${isPassedOn ? PASSED_ON : `the Project Lead or ${SidecarConfig.user()} answers it`}`;

const asked = ({ file, n, decisions, isPassedOn }: LaneAsked): string =>
  [
    `#${n} is on ${file.slug}, ${file.task.state}, and ${isPassedOn ? PASSED_ON : `it waits for ${SidecarConfig.user()}`}.`,
    ...(decisions.length
      ? [`${SidecarConfig.userAtStart()} already decided, on this task:`, ...decisions.map(TaskShown.entry)]
      : []),
    "You hear the decision here.",
  ].join("\n");

const withdrawn = ({ file, n }: LaneWithdrawn): string => `withdrew #${n} on ${file.slug}, which is ${file.task.state}`;

const RAISED: Record<RaiseOutcome, (raised: LaneRaised) => string> = {
  raised: ({ key, model, effort, line, file }) =>
    `raised ${key} to ${model} at ${effort} effort with a ${Count.whole(line)} line on ${file.slug}, and told it`,
  untold: ({ key, model, effort, line, file }) =>
    `raised ${key} to ${model} at ${effort} effort with a ${Count.whole(line)} line on ${file.slug}, but it took no line telling it, so tell it yourself`,
  already: ({ key, file }) => `${key} is already raised on ${file.slug}, so nothing changed`,
};

const raised = (one: LaneRaised): string => RAISED[one.outcome](one);

const done = ({ slug, task }: TaskFile): string => {
  if (task.state === "review") return `${slug} is in review, and waits on ${TaskTesting.left(task)}`;
  if (task.state === "finished") return `${slug} is finished, and waits on ${SidecarConfig.user()}'s mark`;
  return `${slug} is ${task.state}`;
};

const placeOf = ({ assign, backlog, routed, team, thread }: LaneCreated): string => {
  if (team) return `a side thread of #${team}, talked about in its thread ${thread} there`;
  if (backlog) return `${routed ? "routed to" : "in"} the backlog of #${backlog}`;
  const known = assign ? `, one of ${assign.join(", ")}` : "";
  return `in the inbox, since Sidecar could not tell its domain: \`set\` its \`domain\`${known}`;
};

const created = (made: LaneCreated, isPermanent: boolean): string =>
  isPermanent ? made.slug : `${made.slug}\n${placeOf(made)}`;

const tasks = ({ slug }: TaskFile, card: TicketCard): string =>
  [`The card of ${slug}:`, ...TaskShown.tasks(card)].join("\n");

export const TaskSaid = { asked, created, done, judged, raised, settled, tasks, withdrawn };
