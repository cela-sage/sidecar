import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { RuleStore } from "../../../lib/sidecar/rules.ts";
import type { Project, TaskFile } from "../../../shared/types/task.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Projects } from "../projects.ts";
import { TaskFiles } from "./file.ts";

export interface OpenDomain {
  name: string;
  project: string;
  note?: string;
}

export interface DomainEmoji {
  slug: string;
  emoji: string;
}

export interface DomainRoom {
  word: string;
  teams: string[];
  words: string[];
}

export interface Levels {
  domains: boolean;
  teams: boolean;
}

const all = (project?: string): TaskFile[] =>
  TaskFiles.all().filter((one) => Workstreams.isDomain(one.task) && (!project || one.task.project === project));

const teamsOf = ({ task }: Pick<TaskFile, "task">): TaskFile[] =>
  TaskFiles.all().filter(
    (one) => Workstreams.isTeam(one.task) && one.task.project === task.project && one.task.domain === task.domain,
  );

const projectOf = (given: string): Project => {
  const hit = Projects.named(given);
  if (hit) return hit;
  throw new Refusal(`no project '${given}'. One of: ${Projects.list().map((one) => one.key).join(", ")}`, 2);
};

const open = ({ name, project, note = "" }: OpenDomain): TaskFile => {
  const title = name.trim();
  if (!title) throw new Refusal('domain new needs the name in quotes: sidecar domain new "<name>" --project <key>', 2);
  const home = projectOf(project);
  const word = TaskFiles.slugOf(title);
  const slug = `${home.key}-${word}`;
  if (TaskFiles.isTaken(slug)) throw new Refusal(`${slug} is taken already, so the domain was not opened`, 2);
  const domain = TaskFiles.createDomain({ slug, title, description: note, project: home.key, word });
  RuleStore.create({ project: home.key, domain: word }, `What every seat of the ${title} domain needs to know.`);
  return domain;
};

const named = (project: string, given: string): TaskFile | undefined => {
  const lower = given.trim().toLowerCase();
  return all(project).find((one) => [one.title.toLowerCase(), one.task.domain, one.slug].includes(lower));
};

const unknown = (given: string): Refusal =>
  new Refusal(`no domain '${given}'. One of: ${all().map((one) => one.slug).join(", ") || "none yet"}`, 2);

const bySlug = (slug: string): TaskFile => {
  const hit = all().find((one) => one.slug === slug.toLowerCase());
  if (hit) return hit;
  throw unknown(slug);
};

const resolve = (given: string, project?: string): TaskFile => {
  const hit = all().find((one) => one.slug === given.toLowerCase()) ?? (project ? named(project, given) : undefined);
  if (hit) return hit;
  throw unknown(given);
};

const wordsOf = (project: string): string[] => all(project).flatMap((one) => one.task.domain ?? []);

const isOneEmoji = (text: string): boolean => {
  const [first, ...rest] = new Intl.Segmenter().segment(text);
  return !!first && !rest.length && /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u.test(first.segment);
};

const setEmoji = ({ slug, emoji }: DomainEmoji): TaskFile => {
  const chosen = emoji.trim();
  if (chosen && !isOneEmoji(chosen)) throw new Refusal(`'${emoji}' is not one emoji, so the domain keeps what it had`, 2);
  return TaskFiles.reemoji(bySlug(slug), chosen);
};

const roomOf = (file: TaskFile): DomainRoom | undefined => {
  const { domain: word, project } = file.task;
  if (!Workstreams.isDomain(file.task) || !word || !project) return undefined;
  return { word, teams: teamsOf(file).map((one) => one.slug), words: wordsOf(project) };
};

const levelsOf = (project: string): Levels => {
  const domains = all(project);
  return { domains: domains.length > 1, teams: domains.flatMap(teamsOf).length > 1 };
};

export const Domains = { all, bySlug, levelsOf, named, open, resolve, roomOf, setEmoji, teamsOf, wordsOf };
