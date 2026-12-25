import { Refusal } from "../../../lib/refusal.ts";
import { RuleStore } from "../../../lib/rule/store.ts";
import type { Project, TaskFile } from "../../../shared/types/workstream/state.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Domains } from "../project/domain.ts";
import { TaskRecord } from "../tasks/record.ts";
import type { Caller } from "./caller.ts";
import { TaskFiles } from "./file.ts";
import { TaskLane } from "./lane.ts";

export interface DomainInput {
  given: string;
  caller: Caller;
  name: string;
}

interface Landing {
  project: Project;
  domain?: string;
}

const { append: record, saidBy } = TaskRecord;

const seedTeamRule = ({ slug, title }: TaskFile, project: string): void =>
  RuleStore.create({ project, team: slug }, `What every seat of the ${title} team needs to know.`);

const setDomain = ({ given, caller, name }: DomainInput): TaskFile => {
  const file = TaskFiles.open(given);
  if (!Workstreams.isPermanent(file.task)) throw new Refusal(`${file.slug} is temporary, and a team is permanent`, 2);
  const { project } = file.task;
  if (!project) throw new Refusal(`${file.slug} is on no project, so it has no domain to move to`, 2);
  const domain = Domains.named(project, name);
  if (!domain?.task.domain) {
    const known =
      Domains.all(project)
        .map((one) => one.title)
        .join(", ") || "none yet";
    throw new Refusal(`no domain '${name}' on ${project}. One of: ${known}`, 2);
  }
  if (file.task.domain === domain.task.domain) return file;
  const was = file.task.domain && Domains.named(project, file.task.domain)?.title;
  const next = TaskFiles.redomain(file, domain.task.domain);
  seedTeamRule(next, project);
  record(next, { ...saidBy(caller), kind: "domain", ...filled({ was }), now: domain.title });
  return next;
};

export interface LandingOptions {
  file: TaskFile;
  asked: string;
  caller: Caller;
}

// A workstream takes a domain as it lands on a project, so no agent on it ever sits in none.
const landingOf = ({ file, asked, caller }: LandingOptions): Landing => {
  const named = Domains.all().find((one) => one.slug === asked.toLowerCase());
  if (named?.task.project && named.task.domain)
    return { project: Domains.projectOf(named.task.project), domain: named.task.domain };
  const project = Domains.projectOf(asked);
  if (file.task.project === project.key && file.task.domain) return { project, domain: file.task.domain };
  const places = Domains.placesOf(project.key);
  const { seat } = caller;
  const own = seat?.role === "DL" && seat.project === project.key ? seat.domain : undefined;
  const [only] = places.words;
  const domain = own ?? (places.words.size === 1 ? only : undefined);
  return domain ? { project, domain } : { project };
};

const assign = ({ given, caller, project }: { given: string; caller: Caller; project: string }): TaskFile => {
  const file = TaskFiles.open(given);
  const landing = landingOf({ file, asked: project, caller });
  const domain = landing.domain ?? "";
  const moves = domain !== (file.task.domain ?? "");
  const leaves = landing.project.key !== file.task.project;
  const isPermanent = Workstreams.isPermanent(file.task);
  if ((moves || leaves) && isPermanent && file.task.domain)
    throw new Refusal(
      `${file.slug} is permanent, so it stays in its project and its domain moves with sidecar team move ${file.slug} --domain <d>`,
      2,
    );
  const was = file.task.state;
  const now = was === "unassigned" ? "backlog" : was;
  const stamped = TaskFiles.restamp(file, { ...file.task, project: landing.project.key, state: now });
  const next = moves ? TaskFiles.redomain(stamped, domain) : stamped;
  if (moves && isPermanent) seedTeamRule(next, landing.project.key);
  if (leaves || was !== now)
    record(next, {
      ...saidBy(caller),
      kind: "assign",
      project: landing.project.key,
      ...(was === now ? {} : { move: { was, now } }),
    });
  if (moves && domain) {
    const before = file.task.domain ? Domains.named(landing.project.key, file.task.domain)?.title : undefined;
    const after = Domains.named(landing.project.key, domain)?.title ?? domain;
    record(next, { ...saidBy(caller), kind: "domain", ...filled({ was: before }), now: after });
  }
  return next;
};

export interface TeamOpening {
  project: string;
  domain: string;
  name: string;
  rule?: string;
}

/** Opens a team on a domain as the user asked for it, and answers with its slug. */
const openTeam = ({ project, domain, name, rule }: TeamOpening): string => {
  const caller: Caller = { who: "YOU" };
  const { slug } = TaskLane.create({ title: name, kind: "permanent", caller });
  assign({ given: slug, caller, project });
  setDomain({ given: slug, caller, name: domain });
  if (rule?.trim()) RuleStore.write({ address: { project, team: slug }, text: rule });
  return slug;
};

export const TaskPlace = { assign, openTeam, setDomain };
