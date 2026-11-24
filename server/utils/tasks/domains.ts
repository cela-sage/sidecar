import { Refusal } from "../../../lib/sidecar/refusal.ts";
import { RuleStore, type RuleWrite } from "../../../lib/sidecar/rules.ts";
import type { Project, TaskFile } from "../../../shared/types/task.ts";
import { DomainSeats, type DomainPlaces } from "../../../shared/utils/domain-seats.ts";
import { Titles } from "../../../shared/utils/titles.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Projects } from "../projects.ts";
import { TaskFiles } from "./file.ts";

export interface OpenDomain {
  name: string;
  project: string;
  note?: string;
  scope?: Omit<RuleWrite, "address">;
}

export interface DomainEmoji {
  slug: string;
  emoji: string;
}

export interface DomainRoom {
  word: string;
  places: DomainPlaces;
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
  throw new Refusal(
    `no project '${given}'. One of: ${Projects.list()
      .map((one) => one.key)
      .join(", ")}`,
    2,
  );
};

const open = ({ name, project, note = "", scope }: OpenDomain): TaskFile => {
  const title = name.trim();
  if (!title) throw new Refusal('domain new needs the name in quotes: sidecar domain new "<name>" --project <key>', 2);
  const home = projectOf(project);
  const word = TaskFiles.slugOf(title);
  const slug = `${home.key}-${word}`;
  if (TaskFiles.isTaken(slug)) throw new Refusal(`${slug} is taken already, so the domain was not opened`, 2);
  const rule = scope && { ...scope, text: RuleStore.demandScope({ name: title, text: scope.text }) };
  const domain = TaskFiles.createDomain({ slug, title, description: note, project: home.key, word });
  const address = { project: home.key, domain: word };
  if (rule) RuleStore.write({ address, ...rule });
  else RuleStore.create(address, `What every seat of the ${title} domain needs to know.`);
  return domain;
};

const named = (project: string, given: string): TaskFile | undefined => {
  const lower = given.trim().toLowerCase();
  return all(project).find((one) => [one.title.toLowerCase(), one.task.domain, one.slug].includes(lower));
};

const unknown = (given: string): Refusal =>
  new Refusal(
    `no domain '${given}'. One of: ${
      all()
        .map((one) => one.slug)
        .join(", ") || "none yet"
    }`,
    2,
  );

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

const isOneEmoji = (text: string): boolean => {
  const [first, ...rest] = new Intl.Segmenter().segment(text);
  return !!first && !rest.length && /\p{Extended_Pictographic}|\p{Regional_Indicator}|⃣/u.test(first.segment);
};

const setEmoji = ({ slug, emoji }: DomainEmoji): TaskFile => {
  const chosen = emoji.trim();
  if (chosen && !isOneEmoji(chosen))
    throw new Refusal(`'${emoji}' is not one emoji, so the domain keeps what it had`, 2);
  return TaskFiles.reemoji(bySlug(slug), chosen);
};

const placesOf = (project: string, files: TaskFile[] = TaskFiles.all()): DomainPlaces => {
  const theirs = files.filter(({ task }) => task.project === project);
  const wordOf = ({ task }: TaskFile): string => (task.domain ?? "").toLowerCase();
  const isLive = ({ task }: TaskFile): boolean => Workstreams.isDomain(task) && !Workstreams.isArchived(task.state);
  const isPlaced = (one: TaskFile): boolean => !Workstreams.isDomain(one.task) && !!wordOf(one);
  return {
    words: new Set(theirs.filter(isLive).map(wordOf)),
    teams: new Map(theirs.filter(isPlaced).map((one) => [one.slug.toLowerCase(), wordOf(one)])),
  };
};

const demand = ({ slug, task }: TaskFile): void => {
  if (task.domain) return;
  const known = task.project
    ? all(task.project)
        .map((one) => one.slug)
        .join(", ")
    : "";
  throw new Refusal(
    `${slug} sits in no domain, so no agent goes on it: sidecar task ${slug} assign <domain>${known ? `, one of ${known}` : ""}`,
    2,
  );
};

const roomOf = ({ task }: TaskFile): DomainRoom | undefined => {
  const word = task.domain?.toLowerCase();
  return word && task.project ? { word, places: placesOf(task.project) } : undefined;
};

const demandEmpty = (file: TaskFile): void => {
  const teams = teamsOf(file);
  if (!teams.length) return;
  throw new Refusal(
    `${file.slug} still holds ${teams.map((one) => one.title).join(", ")}, so it stays. Move or dismiss each first: sidecar team move <slug> --domain <d>, or sidecar team dismiss <slug>`,
    2,
  );
};

export interface LeadHome {
  domain?: string;
  choices: string[];
}

const slugOf = (project: string, word: string): string => named(project, word)?.slug ?? `${project}-${word}`;

const leadHomeOf = (from = ""): LeadHome | undefined => {
  const title = Titles.parse(from);
  const project = Projects.byToken(title?.token);
  if (title?.role !== "DL" || !project) return undefined;
  const word = DomainSeats.homeOf(title, placesOf(project.key));
  const choices = all(project.key).map((one) => one.slug);
  const domain = word ? slugOf(project.key, word) : undefined;
  return { ...(domain ? { domain } : {}), choices: choices.length ? choices : [project.key] };
};

const seatOf = (from = ""): string | undefined => {
  const title = Titles.parse(from);
  const project = Projects.byToken(title?.token);
  if (!title || !project) return undefined;
  const word = DomainSeats.seatOf(title, placesOf(project.key));
  return word ? slugOf(project.key, word) : undefined;
};

export const Domains = {
  all,
  bySlug,
  demand,
  demandEmpty,
  leadHomeOf,
  named,
  open,
  placesOf,
  projectOf,
  resolve,
  roomOf,
  seatOf,
  setEmoji,
  teamsOf,
};
