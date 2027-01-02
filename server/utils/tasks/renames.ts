import { Refusal } from "../../../lib/refusal.ts";
import { type RuleMove, RuleStore } from "../../../lib/rule/store.ts";
import type { Renamed, TaskFile } from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { Asks } from "../asks/store.ts";
import { ChannelStore } from "../channel/store.ts";
import { ChannelSync } from "../channel/sync.ts";
import { LookStore } from "../look/store.ts";
import { Choices } from "../person/choices.ts";
import { UneditedRules } from "../rule/unedited.ts";
import { Seating } from "../team/seating.ts";
import { Seats } from "../team/seats.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskHistory } from "../workstream/history.ts";
import { HeldChanges } from "./held-changes.ts";

interface Carrying {
  project: string;
  slug: Renamed;
  title: string;
  file: TaskFile;
}

const carryRule = (move: RuleMove): void => {
  RuleStore.carry(move);
  UneditedRules.carry(move);
};

const carryTeam = ({ project, slug }: Carrying): void => {
  TaskFiles.repoint({ field: "team", ...slug });
  Seating.carryTeam(slug);
  Seats.carryTeam(slug);
  Choices.carryTeam(slug);
  carryRule({ from: { project, team: slug.from }, to: { project, team: slug.to } });
};

const carryDomain = ({ project, title, file }: Carrying): void => {
  const word = { from: file.task.domain ?? "", to: Workstreams.slugOf(title) };
  TaskFiles.repoint({ field: "domain", project, ...word });
  Seating.carryDomain({ project, ...word });
  Choices.carryDomain({ project, ...word });
  LookStore.carry({ from: { project, domain: word.from }, to: { project, domain: word.to } });
  HeldChanges.carry(word);
  carryRule({ from: { project, domain: word.from }, to: { project, domain: word.to } });
};

const slugFor = ({ task }: TaskFile, title: string): string =>
  Workstreams.isDomain(task) ? `${task.project}-${Workstreams.slugOf(title)}` : Workstreams.slugOf(title);

const carry = (file: TaskFile, title: string): TaskFile => {
  const { project } = file.task;
  const isDomain = Workstreams.isDomain(file.task);
  if (!project || (!isDomain && !Workstreams.isTeam(file.task))) return file;
  const to = slugFor(file, title);
  if (to === file.slug) return file;
  if (TaskFiles.isTaken(to)) throw new Refusal(`${to} is taken already, so ${file.slug} keeps its name and slug`, 2);
  const slug = { from: file.slug, to };
  TaskFiles.reslug(file, to);
  const carrying = { project, slug, title, file };
  if (isDomain) carryDomain(carrying);
  else carryTeam(carrying);
  TaskFiles.repoint({ field: "parent", ...slug });
  TaskHistory.carry(slug);
  ChannelStore.carry(slug);
  Asks.carry(slug);
  HeldChanges.carry(slug);
  for (const one of [slug.from, slug.to]) ChannelSync.changed(one);
  return TaskFiles.open(to);
};

export const Renames = { carry };
