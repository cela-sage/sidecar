import * as Events from "../../db/events.ts";
import type { Topic } from "../../../shared/types/events.ts";
import type { LiveSession } from "../../../shared/types/conversation/status.ts";
import { Priority, type Project, type TaskFile } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { failureText } from "../../../lib/text.ts";
import { Projects } from "../project/index.ts";
import { isIdle } from "../conversation/turn/idle.ts";
import { deliver } from "../conversation/reach/inbox.ts";
import { liveSessions } from "../conversation/list/index.ts";
import { BRIEF_CLOSING } from "../conversation/reach/marker.ts";
import { Roles } from "../conversation/process/role.ts";
import { Seating } from "../team/seating.ts";
import { Seats } from "../team/seats.ts";
import { TeamBoards } from "../team/board.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskHistory } from "../workstream/history.ts";
import { TaskLane } from "../workstream/lane.ts";
import { ParentSweep } from "./parents.ts";
import { Reviews } from "./review.ts";
import { TicketWorktrees } from "./worktree.ts";

const TOPICS: Topic[] = ["task.changed", "conversation.changed"];
const RETRY_MS = 60_000;

const tried = new Map<string, number>();
const making = new Set<string>();
let offset: number | undefined;
let isSweeping = false;

const rankOf = ({ task }: TaskFile): number => {
  const at = task.priority ? Priority.indexOf(task.priority) : -1;
  return at < 0 ? Priority.length : at;
};

const sinceOf = ({ slug }: TaskFile): string =>
  TaskHistory.read(slug).findLast((entry) => entry.kind === "state" && entry.move.now === "todo")?.at ?? "";

const queueOf = (tickets: TaskFile[]): TaskFile[] =>
  tickets
    .filter(({ task }) => task.state === "todo")
    .map((file) => ({ file, rank: rankOf(file), since: sinceOf(file) }))
    .sort((a, b) => a.rank - b.rank || a.since.localeCompare(b.since))
    .map(({ file }) => file);

const sentBackOf = (slug: string): string | undefined => {
  const last = TaskHistory.read(slug).findLast((entry) => entry.kind === "review");
  if (last?.kind !== "review" || last.verdict !== "back") return undefined;
  const reopen = TicketWorktrees.reopenOf(slug);
  return `It came back from its ${Reviews.STEP_NAME[last.step]} step with this note: "${last.note ?? ""}". Read its comments with \`sidecar task ${slug} comment\`, fix what is wrong, and post a fresh handover comment before running done again.${reopen ? ` ${reopen}` : ""}`;
};

const briefOf = ({ slug, title, path }: TaskFile): string => {
  const back = sentBackOf(slug);
  return [
    `Take the ticket ${slug} from todo: "${title}". Its description is ${path}.`,
    ...(back ? [back] : []),
    `Split it into tasks on your board and start each subject with "${slug}: ", so the ticket shows them as its subtasks.`,
    `If manual user setup (Mongo scripts, API keys, dashboard/auth configs) is needed before QA can test live, post a brief comment with \`sidecar task ${slug} comment "<exact steps>" --kind needs-you\` and pause with \`sidecar task ${slug} state waiting --reason "<what you need>" --on "user"\` instead of running done.`,
    `When ready for review, ensure builds, typechecks, lint, and tests passed on the final code, post a brief handover comment with \`sidecar task ${slug} comment "<commit, passed IC gates, how QA verifies live, any manual steps>" --kind handoff\`, then run: sidecar task ${slug} done`,
    BRIEF_CLOSING,
  ].join(" ");
};

const isFree = (lead: LiveSession): boolean => lead.presence !== "online" || isIdle(lead);

export interface HandOptions {
  team: TaskFile;
  files: TaskFile[];
  sessions: LiveSession[];
}

const leadAsk = (team: TaskFile, project: Project): string =>
  `Sidecar started you as the Accountable Lead of the team ${team.slug} of ${project.name}, because a ticket of the team reached todo. Its document is ${team.path}. Sidecar sends you the ticket next.`;

// A lead that registers late is not started twice, because the retry window outlasts it.
const startLead = async (team: TaskFile): Promise<void> => {
  const id = `lead:${team.slug}`;
  if (making.has(id) || Date.now() - (tried.get(id) ?? 0) < RETRY_MS) return;
  making.add(id);
  tried.set(id, Date.now());
  try {
    const project = Projects.find(team.task.project);
    if (!project?.folder) throw new Error(`${team.slug} has no project folder to start in`);
    const { model, effort, line } = Seats.termsOf("AL", team.slug);
    const ran = await Roles.launch({
      seat: { role: "AL", ...Seating.placeOf(team, "AL") },
      model,
      effort,
      cwd: project.folder,
      prompt: leadAsk(team, project),
      by: "YOU",
    });
    if ("failed" in ran) throw new Error(ran.failed);
    if (ran.key && line) Seats.allocate({ key: ran.key, tokens: line, slug: team.slug });
  } finally {
    making.delete(id);
  }
};

// The lead hears the brief before the ticket moves, so a brief that never lands leaves the ticket in todo for the next sweep.
const hand = async ({ team, files, sessions }: HandOptions): Promise<void> => {
  const parents = ParentSweep.parentsOf(files);
  const tickets = files.filter(
    ({ slug, task }) => Workstreams.isTicket(task) && task.team === team.slug && !parents.has(slug),
  );
  if (tickets.some(({ task }) => task.state === "running")) return;
  const [next] = queueOf(tickets);
  if (!next) return;
  const lead = TeamBoards.leadOf(team.slug, sessions);
  if (!lead)
    return void startLead(team).catch((error: unknown) =>
      console.error(`[dispatch] ${team.slug} got no Accountable Lead: ${failureText(error)}`),
    );
  if (!isFree(lead) || Date.now() - (tried.get(next.slug) ?? 0) < RETRY_MS) return;
  tried.set(next.slug, Date.now());
  const sent = await deliver({ key: lead.key, text: briefOf(next) });
  if (!sent.delivered) return;
  tried.delete(next.slug);
  await TaskLane.state({
    given: next.slug,
    caller: { who: "AL", key: lead.key, ...(lead.name ? { from: lead.name } : {}) },
    state: "running",
  });
};

const handAll = async (): Promise<void> => {
  const files = TaskFiles.all();
  const sessions = liveSessions({ scope: "seated" });
  const teams = files.filter(({ task }) => Workstreams.isTeam(task) && !Workstreams.isArchived(task.state));
  for (const team of teams)
    await hand({ team, files, sessions }).catch((error: unknown) =>
      console.error(`[dispatch] ${team.slug} could not take its next ticket`, error),
    );
};

const sweep = async (): Promise<void> => {
  if (isSweeping) return;
  const isFirst = !offset;
  const slice = Events.read((offset ??= Events.end()), TOPICS);
  offset = slice.offset;
  if (!isFirst && !slice.events.length) return;
  isSweeping = true;
  await handAll().finally(() => (isSweeping = false));
};

export const TicketDispatch = { sweep };
