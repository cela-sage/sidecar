import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { Refusal } from "../../../lib/sidecar/refusal.ts";
import type { ArtifactTask, TaskFile, Tester, TicketFields } from "../../../shared/types/task.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import type { Caller } from "../tasks/caller.ts";
import { Domains } from "../tasks/domains.ts";
import { TaskFiles } from "../tasks/file.ts";
import { TaskRecord } from "../tasks/record.ts";
import { TicketChat } from "./chat.ts";

export interface TicketInput {
  given: string;
  caller: Caller;
  set: Pick<TicketFields, "label" | "priority" | "team"> & { bug?: boolean };
}

export interface TodoAsked {
  file: TaskFile;
  caller: Caller;
  testing?: Tester[];
}

// The lead's domain comes from its title as the server knows it, so a Domain Lead of another domain stays refused.
const isOwnLead = ({ task }: TaskFile, caller: Caller): boolean => {
  if (caller.who !== "DL" || !task.project || !task.domain) return false;
  const home = Domains.leadHomeOf(caller.from)?.domain;
  return !!home && home === Domains.named(task.project, task.domain)?.slug;
};

const demandTodo = ({ file, caller, testing }: TodoAsked): void => {
  if (caller.who !== "YOU" && !isOwnLead(file, caller))
    throw new Refusal(`only ${SidecarConfig.user()} or the ticket's own Domain Lead moves a ticket to todo`, 2);
  if (!Workstreams.isTicket(file.task))
    throw new Refusal(
      `${file.slug} is no ticket, so it has no todo. A ticket is a temporary workstream on a project`,
      2,
    );
  if (!Workstreams.isReady(file.task))
    throw new Refusal(`${file.slug} is not refined yet, and only a refined ticket or a bug moves to todo`, 2);
  if (!file.task.team)
    throw new Refusal(
      `${file.slug} has no team yet, and a team's lead takes it from todo: sidecar task ${file.slug} team <slug>`,
      2,
    );
  if (!testing) throw new Refusal("todo needs who tests it: --testing qa,you,pr in any mix, or --testing none", 2);
};

const teamOf = (file: TaskFile, given: string): TaskFile => {
  const slug = given.replace(/^#/, "").toLowerCase();
  const teams = TaskFiles.all().filter((one) => Workstreams.isTeam(one.task) && one.task.project === file.task.project);
  const team = teams.find((one) => one.slug === slug);
  if (team) return team;
  const known = teams.map((one) => one.slug).join(", ") || "none yet";
  throw new Refusal(`no team '${slug}' on ${file.task.project}. One of: ${known}`, 2);
};

const set = ({ given, caller, set: asked }: TicketInput): TaskFile => {
  const file = TaskFiles.open(given);
  if (!Workstreams.isTicket(file.task))
    throw new Refusal(`${file.slug} is no ticket. A ticket is a temporary workstream on a project`, 2);
  if (asked.label && file.task.state !== "backlog")
    throw new Refusal(`${file.slug} is ${file.task.state}, and a label changes only in the backlog`, 2);
  const team = asked.team ? teamOf(file, asked.team) : undefined;
  const { bug: wasBug, ...kept } = file.task;
  const isBug = typeof asked.bug === "boolean" ? asked.bug : !!wasBug;
  const fields = {
    ...(asked.label && asked.label !== Workstreams.labelOf(file.task) ? { label: asked.label } : {}),
    ...(asked.priority && asked.priority !== file.task.priority ? { priority: asked.priority } : {}),
    ...(team && team.slug !== file.task.team ? { team: team.slug } : {}),
  };
  const flipped = isBug === !!wasBug ? {} : { bug: isBug };
  const changes = { ...fields, ...flipped };
  if (!Object.keys(changes).length) return file;
  const task: ArtifactTask = { ...kept, ...fields, ...(isBug ? { bug: true as const } : {}) };
  const stamped = TaskFiles.restamp(file, task);
  const domain = team?.task.domain;
  const next = domain && domain !== stamped.task.domain ? TaskFiles.redomain(stamped, domain) : stamped;
  TaskRecord.append(next, { ...TaskRecord.saidBy(caller), kind: "ticket", ...changes });
  if (fields.label === "refine") TicketChat.refine(next);
  return next;
};

export const Tickets = { demandTodo, set };
