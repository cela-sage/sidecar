import { resolve } from "node:path";
import z from "zod";
import { isDir, isFile } from "../../lib/files.ts";
import { Sidecar, expandHome } from "../../lib/sidecar/paths.ts";
import { Refusal } from "../../lib/sidecar/refusal.ts";
import { RuleStore } from "../../lib/sidecar/rules.ts";
import type { Project, ProjectRow, TaskFile } from "../../shared/types/task.ts";
import { FileKind } from "../../shared/utils/file-kind.ts";
import * as Events from "../db/events.ts";
import { Projects } from "./projects.ts";
import { RuleDraft } from "./rules/draft.ts";
import { Domains } from "./tasks/domains.ts";
import { TaskFiles } from "./tasks/file.ts";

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
    .transform((list) => [...new Set(list)]),
  icon: z
    .string()
    .regex(/^\p{RGI_Emoji}$/v)
    .optional(),
  image: Path.optional(),
});
const NewDomain = z.object({
  name: z.string().trim().min(1),
  note: z.string().trim().optional(),
  emoji: z.string().optional(),
  rule: z.string(),
  isDraft: z.boolean().optional(),
});
const Created = Fields.extend({
  token: Token.optional(),
  rule: z.object({ text: z.string().max(RuleStore.MAX_CHARS), isDraft: z.boolean() }).optional(),
  domains: z.array(NewDomain).optional(),
});
const Whole = Fields.extend({ token: Token });

type Created = z.infer<typeof Created>;
type Whole = z.infer<typeof Whole>;
type NewDomain = z.infer<typeof NewDomain>;

export interface ProjectCreated extends Project {
  domains: { slug: string; title: string }[];
}

// Any page on the sidecar's origin can load a project's picture, so it is never a file the sidecar keeps for itself.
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
  if (row.image && !isPicture(row.image))
    throw new Refusal(`${row.image} is not an image file the sidecar can show`, 2);
  return row;
};

const changed = <T extends Project>(project: T): T => {
  Events.publish({ topic: "projects.changed", key: "", data: {} });
  return project;
};

const domainsChecked = (key: string, domains: NewDomain[]): void => {
  const slugs = domains.map(({ name }) => `${key}-${TaskFiles.slugOf(name)}`);
  const repeated = slugs.find((slug, at) => slugs.indexOf(slug) !== at);
  if (repeated) throw new Refusal(`two domains would both be #${repeated}, so rename one`, 2);
  const taken = slugs.find((slug) => TaskFiles.isTaken(slug));
  if (taken) throw new Refusal(`#${taken} is taken already, so rename that domain`, 2);
  for (const { name, rule } of domains) RuleStore.demandScope({ name, text: rule });
};

const opened = (project: string, { name, note, emoji, rule, isDraft = false }: NewDomain): TaskFile => {
  const domain = Domains.open({ name, project, scope: { text: rule, isDraft }, ...(note ? { note } : {}) });
  if (emoji) Domains.setEmoji({ slug: domain.slug, emoji });
  return domain;
};

const create = ({ rule, token, domains = [], ...fields }: Created): ProjectCreated => {
  const key = Projects.keyOf(fields.name);
  if (Projects.find(key)) throw new Refusal(`the project ${key} exists already`, 2);
  domainsChecked(key, domains);
  const project = Projects.save(checked({ key, token: token ?? fields.name, ...fields }));
  RuleStore.create({ project: key });
  if (rule) RuleStore.write({ address: { project: key }, ...rule });
  else void RuleDraft.start({ project });
  const made = domains.map((one) => opened(key, one));
  return changed({ ...project, domains: made.map(({ slug, title }) => ({ slug, title })) });
};

const replace = (key: string, fields: Whole): Project => {
  if (!Projects.find(key)) throw new Refusal(`no project '${key}'`, 2);
  return changed(Projects.save(checked({ key, ...fields })));
};

export const ProjectEdit = { Created, Path, Whole, create, isPicture, replace };
