import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { listDir, readHead } from "../../../lib/file.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { Resolve } from "../artifact/slug.ts";
import { TicketIds } from "../tasks/ids.ts";
import { Sidecar } from "../../../lib/sidecar/paths.ts";
import { Stamp, type StampFields } from "../../../lib/artifact/stamp.ts";
import type {
  ArtifactTask,
  Renamed,
  TaskFile,
  TicketFields,
  WorkstreamKind,
} from "../../../shared/types/workstream/state.ts";
import { Workstreams } from "../../../shared/utils/workstream/name.ts";
import { filled } from "../../../shared/utils/filled.ts";

export interface NewTask {
  title: string;
  description?: string;
  kind?: WorkstreamKind;
  bug?: boolean;
  parent?: string;
}

export interface NewDomain {
  slug: string;
  title: string;
  description?: string;
  project: string;
  word: string;
}

export type NewRoom = Omit<NewDomain, "word">;

export interface NewSpinoff {
  slug: string;
  title: string;
  description?: string;
  team: string;
  thread: string;
}

const H1 = /^#[ \t]+(.+?)[ \t#]*$/m;
const COMMENTS = /<!--[\s\S]*?-->/g;
const PARTS = ["Problem", "Pain point", "Solution", "Impact"];

interface Described {
  path: string;
  text: string;
  pages?: readonly string[];
}

const describe = ({ path, text, pages }: Described): TaskFile | undefined => {
  const fields = Stamp.fields(text);
  const task = Stamp.task(fields);
  if (!task) return undefined;
  const slug = Resolve.slug(path, pages);
  const title = fields.title || H1.exec(text.replace(COMMENTS, ""))?.[1] || slug;
  return { path, slug, title, description: fields.description, task };
};

const notTask = (given: string, { team, thread }: StampFields): string =>
  team
    ? `${given} is a spinoff of #${team}, so it has no lane or channel of its own: speak in the thread ${thread} of #${team}`
    : `${given} is not a task, since its stamp holds no state. A new one opens with sidecar task new "<title>"`;

const open = (given: string, session?: string): TaskFile => {
  const path = Resolve.path(given, session);
  if (!path.endsWith(".md")) throw new Refusal(`${given} is not a .md, and only a .md is a task`, 2);
  const text = readFileSync(path, "utf8");
  const found = describe({ path, text });
  if (!found) throw new Refusal(notTask(given, Stamp.fields(text)), 2);
  return found;
};

/** The same for a ticket, where `why` ends the sentence that refuses anything else. */
const openTicket = (given: string, why: string): TaskFile => {
  const file = open(given);
  if (!Workstreams.isTicket(file.task)) throw new Refusal(`${file.slug} is no ticket${why}`, 2);
  return file;
};

const all = (): TaskFile[] => {
  const dir = Sidecar.artifacts();
  const names = listDir(dir);
  const pages = Resolve.ranked(dir, names);
  return names
    .filter((name) => name.endsWith(".md"))
    .flatMap((name) => describe({ path: join(dir, name), text: readHead(join(dir, name)), pages }) ?? []);
};

const localDate = (at: Date): string =>
  `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;

// Read again at the write, since a thread may have landed in the same file a moment before.
const restamp = (file: TaskFile, task: ArtifactTask): TaskFile => {
  const text = readFileSync(file.path, "utf8");
  const patch = {
    ...Stamp.ticketFields(task),
    project: task.project ?? "",
    state: task.state,
    updated: localDate(new Date()),
  };
  const numbered = TicketIds.land({
    task,
    stamped: Stamp.fields(text),
    write: (ids) => writeFileSync(file.path, Stamp.write(text, { ...patch, ...ids })),
  });
  return { ...file, task: { ...task, ...numbered } };
};

// A ticket's file name is the slug every link holds, so a new title rewrites the stamp and the heading and never the name.
const retitle = (file: TaskFile, title: string): TaskFile => {
  const stamped = Stamp.write(readFileSync(file.path, "utf8"), { title, updated: localDate(new Date()) });
  writeFileSync(file.path, H1.test(stamped) ? stamped.replace(H1, () => `# ${title}`) : stamped);
  return { ...file, title };
};

// A team or a domain takes the slug of its new name, and its old slug stays in was so an exact old name still finds it.
const reslug = (file: TaskFile, slug: string): TaskFile => {
  const path = pathOf(slug);
  const was = [...(file.task.was ?? []), file.slug];
  renameSync(file.path, path);
  writeFileSync(path, Stamp.write(readFileSync(path, "utf8"), { slug, was: was.join(", ") }));
  return { ...file, path, slug, task: { ...file.task, was } };
};

export interface Repoint extends Renamed {
  field: "team" | "parent" | "domain";
  project?: string;
}

const repoint = ({ field, from, to, project }: Repoint): void => {
  const dir = Sidecar.artifacts();
  for (const path of listDir(dir).flatMap((name) => (name.endsWith(".md") ? [join(dir, name)] : []))) {
    const fields = Stamp.fields(readHead(path));
    if (fields[field] !== from || (project && fields.project !== project)) continue;
    writeFileSync(path, Stamp.write(readFileSync(path, "utf8"), { [field]: to }));
  }
};

const redescribe = (file: TaskFile, description: string): TaskFile => {
  const patch = { description, updated: localDate(new Date()) };
  writeFileSync(file.path, Stamp.write(readFileSync(file.path, "utf8"), patch));
  return { ...file, description: description || undefined };
};

const permanentOf = (kind?: WorkstreamKind): "permanent" | undefined => (kind === "permanent" ? kind : undefined);

const makeTemporary = (file: TaskFile): TaskFile => {
  const patch = { kind: "", updated: localDate(new Date()) };
  writeFileSync(file.path, Stamp.write(readFileSync(file.path, "utf8"), patch));
  return { ...file, task: { ...file.task, kind: undefined } };
};

const redomain = (file: TaskFile, domain: string): TaskFile => {
  writeFileSync(file.path, Stamp.write(readFileSync(file.path, "utf8"), { domain, updated: localDate(new Date()) }));
  return { ...file, task: { ...file.task, domain } };
};

const reemoji = (file: TaskFile, emoji: string): TaskFile => {
  writeFileSync(file.path, Stamp.write(readFileSync(file.path, "utf8"), { emoji, updated: localDate(new Date()) }));
  return { ...file, task: { ...file.task, emoji: emoji || undefined } };
};

const reicon = (file: TaskFile, icon: string): TaskFile => {
  writeFileSync(file.path, Stamp.write(readFileSync(file.path, "utf8"), { icon, updated: localDate(new Date()) }));
  return { ...file, task: { ...file.task, icon: icon || undefined } };
};

const isTaken = (slug: string): boolean =>
  ["html", "ipynb", "md"].some((format) => existsSync(join(Sidecar.artifacts(), `${slug}.${format}`)));

const freeSlug = (title: string): string => {
  const base = Workstreams.slugOf(title);
  let slug = base;
  for (let n = 2; isTaken(slug); n += 1) slug = `${base}-${n}`;
  return slug;
};

const pathOf = (slug: string): string => join(Sidecar.artifacts(), `${slug}.md`);

const fourParts = (title: string): string => `# ${title}\n\n${PARTS.map((part) => `## ${part}\n`).join("\n")}`;

export interface FileWriteNewOptions {
  path: string;
  body: string;
  fields: StampFields;
}

const writeNew = ({ path, body, fields }: FileWriteNewOptions): void => {
  mkdirSync(Sidecar.artifacts(), { recursive: true });
  writeFileSync(path, Stamp.write(body, { ...fields, updated: localDate(new Date()) }), { flag: "wx" });
};

const create = ({ title, description = "", kind, bug = false, parent }: NewTask): TaskFile => {
  const slug = freeSlug(title);
  const path = pathOf(slug);
  const permanent = permanentOf(kind);
  const ticket: TicketFields = { ...(bug ? { bug: true } : {}), ...filled({ parent }) };
  writeNew({
    path,
    body: fourParts(title),
    fields: { ...Stamp.ticketFields(ticket), slug, title, description, kind: permanent, state: "unassigned" },
  });
  const task: ArtifactTask = { state: "unassigned", ...filled({ kind: permanent }), ...ticket };
  return { path, slug, title, description: description || undefined, task };
};

const createDomain = ({ slug, title, description = "", project, word }: NewDomain): TaskFile => {
  const path = pathOf(slug);
  writeNew({
    path,
    body: `# ${title}\n`,
    fields: { slug, title, description, kind: "domain", project, domain: word, state: "running" },
  });
  const task: ArtifactTask = { state: "running", project, kind: "domain", domain: word };
  return { path, slug, title, description: description || undefined, task };
};

const createRoom = ({ slug, title, description = "", project }: NewRoom): TaskFile => {
  const path = pathOf(slug);
  writeNew({
    path,
    body: `# ${title}\n`,
    fields: { slug, title, description, kind: "room", project, state: "running" },
  });
  return {
    path,
    slug,
    title,
    description: description || undefined,
    task: { state: "running", project, kind: "room" },
  };
};

// No state line, so a spinoff never counts as a workstream: no row, no lane and no channel, only its team's thread.
const createSpinoff = ({ slug, title, description = "", team, thread }: NewSpinoff): string => {
  const path = pathOf(slug);
  writeNew({ path, body: fourParts(title), fields: { slug, title, description, team, thread } });
  return path;
};

export const TaskFiles = {
  PARTS,
  all,
  create,
  createDomain,
  createRoom,
  createSpinoff,
  freeSlug,
  isTaken,
  makeTemporary,
  open,
  openTicket,
  pathOf,
  redescribe,
  redomain,
  reemoji,
  reicon,
  repoint,
  reslug,
  restamp,
  retitle,
};
