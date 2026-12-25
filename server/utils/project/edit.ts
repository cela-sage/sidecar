import { resolve } from "node:path";
import { uniq } from "es-toolkit";
import z from "zod";
import { isDir, isFile } from "../../../lib/file.ts";
import { Sidecar, expandHome } from "../../../lib/sidecar/paths.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { RuleStore } from "../../../lib/rule/store.ts";
import type { Project, ProjectRow, TaskFile } from "../../../shared/types/workstream/state.ts";
import { FileKind } from "../../../shared/utils/file.ts";
import { Outfits } from "../../../shared/utils/look/outfit.ts";
import { Palette } from "../../../shared/utils/look/palette.ts";
import { FaceIcon } from "../../../shared/utils/project/index.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { filled } from "../../../shared/utils/filled.ts";
import * as Events from "../../db/events.ts";
import { LeadBlocks } from "../look/block.ts";
import { Projects } from "./index.ts";
import { RuleDraft } from "../rule/draft.ts";
import { Domains } from "./domain.ts";
import { TaskFiles } from "../workstream/file.ts";
import { TaskPlace } from "../workstream/place.ts";
import { TaskLane } from "../workstream/lane.ts";
import type { Caller } from "../workstream/caller.ts";

const Path = z
  .string()
  .trim()
  .regex(/^(\/|~\/)/)
  .transform((path) => resolve(expandHome(path)));
const Token = z
  .string()
  .trim()
  .regex(/^[^[\]]+$/);
const Fields = z.object({
  name: z.string().trim().min(1),
  folders: z
    .array(Path)
    .min(1)
    .transform((list) => uniq(list)),
  icon: z.union([z.string().regex(/^\p{RGI_Emoji}$/v), FaceIcon.Shape]).optional(),
  image: Path.optional(),
});
const NewTeam = z.object({
  name: z.string().trim().min(1),
  rule: z.string().max(RuleStore.MAX_CHARS).optional(),
});
const NewDomain = z.object({
  name: z.string().trim().min(1),
  note: z.string().trim().optional(),
  icon: FaceIcon.Shape.optional(),
  color: z.enum(Palette.COLORS).optional(),
  outfit: Outfits.Shape.refine(({ drawn, worn }) =>
    [worn, ...drawn].every(({ wear }) => LeadBlocks.bodyOf(wear)),
  ).optional(),
  rule: z.string(),
  teams: z.array(NewTeam).max(24).default([]),
});
const Created = Fields.extend({
  token: Token.optional(),
  rule: z.object({ text: z.string().max(RuleStore.MAX_CHARS) }).optional(),
  domains: z.array(NewDomain).optional(),
});
const Whole = Fields.extend({ token: Token });

type Created = z.infer<typeof Created>;
type Whole = z.infer<typeof Whole>;
type NewDomain = z.infer<typeof NewDomain>;
type NewTeam = z.infer<typeof NewTeam>;

const OWNER: Caller = { who: "YOU" };

export interface ProjectCreated extends Project {
  domains: { slug: string; title: string; teams: string[] }[];
}

// Any page on Sidecar's origin can load a project's picture, so it is never a file Sidecar keeps for itself.
const isPicture = (path: string): boolean => isFile(path) && FileKind.of(path) === "image" && !Sidecar.isPrivate(path);

const checked = (row: ProjectRow): ProjectRow => {
  const others = Projects.list().filter((one) => one.key !== row.key);
  const clash = others.find((one) => one.token.toLowerCase() === row.token.toLowerCase());
  if (clash) throw new Refusal(`the token ${row.token} already belongs to ${clash.name}`, 2);
  for (const folder of row.folders) {
    if (!isDir(folder)) throw new Refusal(`the folder ${folder} does not exist`, 2);
    const holder = others.find((one) => one.folders.includes(folder));
    if (holder) throw new Refusal(`the folder ${folder} already belongs to ${holder.name}`, 2);
  }
  if (row.image && !isPicture(row.image)) throw new Refusal(`${row.image} is not an image file Sidecar can show`, 2);
  return row;
};

const changed = <T extends Project>(project: T): T => {
  Events.publish({ topic: "projects.changed", key: "", data: {} });
  return project;
};

const domainsChecked = (key: string, domains: NewDomain[]): void => {
  const slugs = domains.map(({ name }) => `${key}-${Workstreams.slugOf(name)}`);
  const repeated = slugs.find((slug, at) => slugs.indexOf(slug) !== at);
  if (repeated) throw new Refusal(`two domains would both be #${repeated}, so rename one`, 2);
  const teams = domains.flatMap((one) => one.teams.map(({ name }) => Workstreams.slugOf(name)));
  const twice = teams.find((slug, at) => teams.indexOf(slug) !== at);
  if (twice) throw new Refusal(`two teams would both be #${twice}, so rename one`, 2);
  const taken = slugs.find((slug) => TaskFiles.isTaken(slug));
  if (taken) throw new Refusal(`#${taken} is taken already, so rename that domain`, 2);
};

// The chart says what a domain is and which others there are, so no rule on it can stop the project from being made.
const scoped = (domains: NewDomain[]): NewDomain[] =>
  domains.map((one) => {
    const { name, note, rule } = one;
    const others = domains.filter((other) => other !== one).map((other) => other.name);
    const leaves = others.length ? `what ${others.join(", ")} own` : "what sits outside this project";
    return { ...one, rule: RuleStore.filledScope({ name, text: rule, owns: note || `the work of ${name}`, leaves }) };
  });

const opened = (project: string, { name, note, icon, color, outfit, rule }: NewDomain): TaskFile => {
  const domain = Domains.open({ name, project, scope: { text: rule }, ...filled({ color, note, outfit }) });
  if (icon) Domains.setIcon({ slug: domain.slug, icon });
  return domain;
};

export interface TeamOpening {
  project: string;
  domain: string;
  team: NewTeam;
}

const teamOpened = ({ project, domain, team: { name, rule } }: TeamOpening): string => {
  const { slug } = TaskLane.create({ title: name, kind: "permanent", caller: OWNER });
  TaskPlace.assign({ given: slug, caller: OWNER, project });
  TaskPlace.setDomain({ given: slug, caller: OWNER, name: domain });
  if (rule?.trim()) RuleStore.write({ address: { project, team: slug }, text: rule });
  return slug;
};

const create = ({ rule, token, domains: given = [], ...fields }: Created): ProjectCreated => {
  const key = Projects.keyOf(fields.name);
  if (Projects.find(key))
    throw new Refusal(`a project is named ${fields.name} already, so give this one another name`, 2);
  domainsChecked(key, given);
  const domains = scoped(given);
  const project = Projects.save(checked({ key, token: token ?? fields.name, ...fields }));
  RuleStore.create({ project: key });
  if (rule) RuleStore.write({ address: { project: key }, ...rule });
  else void RuleDraft.start({ project });
  const files = domains.map((one) => ({ ...one, file: opened(key, one) }));
  const made = files.map(({ file: { slug, title }, name, teams }) => ({
    slug,
    teams: teams.map((team) => teamOpened({ domain: name, project: key, team })),
    title,
  }));
  return changed({ ...project, domains: made });
};

const replace = (key: string, fields: Whole): Project => {
  if (!Projects.find(key)) throw new Refusal(`no project '${key}'`, 2);
  return changed(Projects.save(checked({ key, ...fields })));
};

export const ProjectEdit = { Created, Path, Whole, create, isPicture, replace };
