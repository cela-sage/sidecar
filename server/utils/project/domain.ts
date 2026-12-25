import { Refusal } from "../../../lib/refusal.ts";
import { RuleStore, type RuleWrite } from "../../../lib/rule/store.ts";
import type { Seat } from "../../../shared/types/conversation/status.ts";
import type { LookColor } from "../../../shared/types/look.ts";
import type { Project, TaskFile } from "../../../shared/types/workstream/state.ts";
import type { Outfit } from "../../../shared/utils/look/outfit.ts";
import { FaceIcon } from "../../../shared/utils/project/index.ts";
import { Seated } from "../../../shared/utils/seated.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { filled } from "../../../shared/utils/filled.ts";
import { DomainLooks } from "../look/domain.ts";
import { Projects } from "./index.ts";
import { TaskFiles } from "../workstream/file.ts";

export interface OpenDomain {
  name: string;
  project: string;
  note?: string;
  scope?: Omit<RuleWrite, "address">;
  color?: LookColor;
  outfit?: Outfit;
}

export interface DomainEmoji {
  slug: string;
  emoji: string;
}

export interface DomainIcon {
  slug: string;
  icon: string;
}

// The domains that are open in a project, and the domain each of its teams sits in.
export interface DomainPlaces {
  words: Set<string>;
  teams: Map<string, string>;
}

export interface DomainRoom {
  word: string;
  teams: ReadonlyMap<string, string>;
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

const open = ({ name, project, note = "", scope, color, outfit }: OpenDomain): TaskFile => {
  const title = name.trim();
  if (!title) throw new Refusal('domain new needs the name in quotes: sidecar domain new "<name>" --project <key>', 2);
  const home = projectOf(project);
  const word = Workstreams.slugOf(title);
  const slug = `${home.key}-${word}`;
  if (TaskFiles.isTaken(slug)) throw new Refusal(`${slug} is taken already, so the domain was not opened`, 2);
  const rule = scope && { ...scope, text: RuleStore.demandScope({ name: title, text: scope.text }) };
  const domain = TaskFiles.createDomain({ slug, title, description: note, project: home.key, word });
  DomainLooks.open({ file: domain, ...filled({ color, outfit }) });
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

// The server cannot read Ink's set, so it takes any icon name's shape or a drawing, and the app draws the default for a name Ink lacks.
const setIcon = ({ slug, icon }: DomainIcon): TaskFile => {
  const chosen = icon.trim();
  if (chosen && !FaceIcon.isIcon(chosen))
    throw new Refusal(`'${icon}' is not an Ink icon's name, such as code or spark, so the domain keeps what it had`, 2);
  return TaskFiles.reicon(bySlug(slug), chosen);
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
  return word && task.project ? { word, teams: placesOf(task.project).teams } : undefined;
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

const leadHomeOf = (seat?: Seat): LeadHome | undefined => {
  const project = seat?.project;
  if (seat?.role !== "DL" || !project) return undefined;
  const choices = all(project).map((one) => one.slug);
  const domain = seat.domain ? slugOf(project, seat.domain) : undefined;
  return { ...filled({ domain }), choices: choices.length ? choices : [project] };
};

// The domain workstream a lead sits on.
const seatOf = (seat?: Seat): string | undefined => {
  const word = Seated.leadDomainOf(seat);
  return word && seat?.project ? slugOf(seat.project, word) : undefined;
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
  setIcon,
  teamsOf,
};
