import { readFileSync } from "node:fs";
import { SidecarConfig } from "../../../lib/config.ts";
import { Refusal } from "../../../lib/refusal.ts";
import type { ArtifactTask, TaskFile, Tester, TicketFields } from "../../../shared/types/workstream/state.ts";
import { TicketSource } from "../../../shared/utils/ticket/source.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import type { Caller } from "../workstream/caller.ts";
import { Domains } from "../project/domain.ts";
import { TaskFiles } from "../workstream/file.ts";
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
  const home = Domains.leadHomeOf(caller.seat)?.domain;
  return !!home && home === Domains.named(task.project, task.domain)?.slug;
};

const hasVisual = ({ path }: TaskFile): boolean => {
  const { body } = TicketSource.split(readFileSync(path, "utf8"));
  const visuals = [
    /^ {0,3}(?:```|~~~)[ \t]*(?:mermaid|svg|html)\b/m,
    /!\[[^\]]*\]\([^)]+\)|<img\b/i,
    /https:\/\/claude\.ai\/(?:code\/)?(?:artifact|design)\//,
  ];
  return visuals.some((visual) => visual.test(body));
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
  if (caller.who !== "YOU" && !hasVisual(file))
    throw new Refusal(
      `${file.slug} opens on no visual, and an agent moves a ticket to todo only once it has one: a mermaid, svg or html fence, an image, or a link to its page of the product's design`,
      2,
    );
  if (!testing)
    throw new Refusal(
      "todo needs who tests it: --testing none where its team checks it, or qa,you,pr in any mix where a test can still change the result",
      2,
    );
};

// Whether a team's work gets tested is a decision, so the team that built it asks its Domain Lead instead of adding a tester itself.
const demandTesters = ({ file, caller }: Omit<TodoAsked, "testing">): void => {
  if (!Workstreams.isTicket(file.task)) throw new Refusal(`${file.slug} is no ticket, so nobody tests it`, 2);
  if (caller.who !== "YOU" && !isOwnLead(file, caller))
    throw new Refusal(`only ${SidecarConfig.user()} or the ticket's own Domain Lead picks who tests it`, 2);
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
  const file = TaskFiles.openTicket(given, ". A ticket is a temporary workstream on a project");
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

export const Tickets = { demandTesters, demandTodo, set };
