import { sortBy } from "es-toolkit";
import { SidecarConfig } from "../../../lib/config.ts";
import { Pace } from "../../../lib/pace.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import type { Project, TaskFile } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { failureText } from "../../../lib/text.ts";
import { EventSweep } from "../event/index.ts";
import { Projects } from "../project/index.ts";
import { isIdle } from "../conversation/turn/idle.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { BRIEF_CLOSING } from "../conversation/reach/marker.ts";
import { Roles } from "../conversation/process/role.ts";
import { Allocations } from "../team/allocations.ts";
import { Seating } from "../team/seating.ts";
import { Seats } from "../team/seats.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskHistory } from "../workstream/history.ts";
import { TaskLane } from "../workstream/lane.ts";
import { WrapHold } from "../wrap/hold.ts";
import { ParentSweep } from "./parents.ts";
import { Reviews } from "./review.ts";
import { TicketWorktrees } from "./worktree.ts";

const RETRY_MS = 60_000;

const tries = Pace.tries(RETRY_MS);

const queueOf = (tickets: TaskFile[]): TaskFile[] =>
  sortBy(
    tickets
      .filter(({ task }) => task.state === "todo")
      .map((file) => ({
        file,
        rank: Workstreams.rankOf(file.task),
        since: TaskHistory.movedAt(file.slug, "todo") ?? "",
      })),
    ["rank", "since"],
  ).map(({ file }) => file);

const sentBackOf = (slug: string): string | undefined => {
  const last = TaskHistory.read(slug).findLast((entry) => entry.kind === "review");
  if (last?.kind !== "review" || last.verdict !== "back") return undefined;
  const reopen = TicketWorktrees.reopenOf(slug);
  return `It came back from its ${Reviews.STEP_NAME[last.step]} step with this note: "${last.note ?? ""}". Read its \`comments\` with your \`task\` tool, fix what is wrong, and add a fresh \`handoff\` comment before \`done\`.${reopen ? ` ${reopen}` : ""}`;
};

const briefOf = ({ slug, title, path }: TaskFile): string => {
  const back = sentBackOf(slug);
  return [
    `Take the ticket ${slug} from todo: "${title}". Its description is ${path}.`,
    ...(back ? [back] : []),
    "When one person can build it, build it yourself now. Otherwise split it into parts and send each Individual Contributor its own as a message.",
    `Before you build, write its tasks on its card with \`tasks\` of your \`task\` tool, and keep them true as you go, because ${SidecarConfig.user()} follows the work there. A question for them goes on the card too, with \`escalate\`.`,
    `If manual user setup (database scripts, API keys, dashboard/auth configs) is needed before QA can test live, add a brief \`needs-you\` comment with the exact steps and set the \`state\` to \`waiting\` on \`user\`, with your \`task\` tool, instead of \`done\`.`,
    `When ready for review, builds, typechecks, lint, and tests have passed on the final code, in one full run by whoever built it. Add a brief \`handoff\` comment: the commit, the passed IC gates, how QA verifies live and any manual steps. Its receipt goes in \`attach\`, a picture or a recording of it working, the log in a fenced block where nothing shows, or for work that doesn't run the design, document or file itself. Then \`done\`.`,
    BRIEF_CLOSING,
  ].join(" ");
};

const leadOf = (team: TaskFile, sessions: LiveSession[]): LiveSession | undefined =>
  Seated.latestFirst(sessions.filter(({ seat }) => seat.role === "AL" && Seated.worksOn(seat, team)))[0];

const isFree = (lead: LiveSession): boolean => lead.presence !== "online" || isIdle(lead);

export interface HandOptions {
  team: TaskFile;
  files: TaskFile[];
  sessions: LiveSession[];
}

const leadAsk = (team: TaskFile, project: Project): string =>
  `Sidecar started you as the Accountable Lead of the team ${team.slug} of ${project.name}, because a ticket of the team reached todo. Its document is ${team.path}. Sidecar sends you the ticket next.`;

// A lead that registers late is not started twice, because the retry window outlasts it.
const startLead = (team: TaskFile): Promise<void> =>
  tries.run(`lead:${team.slug}`, async () => {
    const project = Projects.find(team.task.project);
    if (!project?.folder) throw new Error(`${team.slug} has no project folder to start in`);
    const { model, effort, line } = Seats.termsOf("AL", team.slug);
    const ran = await Roles.launch({
      seat: { role: "AL", ...Seating.placeOf(team, "AL") },
      model,
      effort,
      prompt: leadAsk(team, project),
      by: "YOU",
    });
    if ("failed" in ran) throw new Error(ran.failed);
    if (ran.key && line) Allocations.give({ key: ran.key, tokens: line, slug: team.slug });
  });

// The lead hears the brief before the ticket moves, so a brief that never lands leaves the ticket in todo for the next sweep.
const hand = async ({ team, files, sessions }: HandOptions): Promise<void> => {
  const parents = ParentSweep.parentsOf(files);
  const tickets = files.filter(
    ({ slug, task }) => Workstreams.isTicket(task) && task.team === team.slug && !parents.has(slug),
  );
  if (tickets.some(({ task }) => task.state === "running")) return;
  const [next] = queueOf(tickets);
  if (!next) return;
  const lead = leadOf(team, sessions);
  if (!lead)
    return void startLead(team).catch((error: unknown) =>
      console.error(`[dispatch] ${team.slug} got no Accountable Lead: ${failureText(error)}`),
    );
  if (!isFree(lead) || !tries.take(next.slug)) return;
  const sent = await deliver({ key: lead.key, text: briefOf(next), isHandover: true });
  if (!sent.delivered) return;
  tries.clear(next.slug);
  await TaskLane.state({
    given: next.slug,
    caller: { who: "AL", key: lead.key, ...filled({ from: lead.name }) },
    state: "running",
  });
};

const handAll = async (): Promise<void> => {
  const files = TaskFiles.all();
  const sessions = liveSessions();
  const isHeld = WrapHold.look(files.filter(({ task }) => task.state === "todo"));
  const teams = files.filter(
    (one) => Workstreams.isTeam(one.task) && Workstreams.isLive(one) && !isHeld(one.task.project),
  );
  for (const team of teams)
    await hand({ team, files, sessions }).catch((error: unknown) =>
      console.error(`[dispatch] ${team.slug} could not take its next ticket`, error),
    );
};

const sweep = EventSweep.of({
  topics: ["task.changed", "conversation.changed"],
  run: handAll,
  failure: "[dispatch] could not sweep the todo tickets",
});

export const TicketDispatch = { sweep };
