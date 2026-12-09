import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { readTextSafe } from "../../../lib/files.ts";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import type { Project, TaskFile } from "../../../shared/types/task.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Agent } from "../models/agent.ts";
import { Projects } from "../projects.ts";
import { Domains } from "../tasks/domains.ts";

const INSTRUCTION =
  "Each task below waits for a home. Pick the one domain it belongs to from the domains listed under each project, or the project itself when it lists no domain, or none when the task says too little to tell. Answer with one line per task, written as slug: domain slug, slug: project key or slug: none, and nothing else.";
const NONE = "none";
const TASK_CHARS = 900;
const PROJECT_CHARS = 500;
const COMMENTS = /<!--[\s\S]*?-->/g;

interface Home {
  project: Project;
  domains: TaskFile[];
}

const known = new Map<string, string>();
const running = new Map<string, Promise<void>>();

const signatureOf = (file: TaskFile): string => {
  const { mtimeMs, size } = statSync(file.path);
  return `${file.slug}@${size}:${mtimeMs}`;
};

const homes = (): Home[] =>
  Projects.list().map((project) => ({
    project,
    domains: Domains.all(project.key).filter((one) => !Workstreams.isArchived(one.task.state)),
  }));

const domainLine = ({ slug, title, description }: TaskFile): string =>
  `- ${slug}: ${title}${description ? `, ${description}` : ""}`;

const projectLine = ({ project, domains }: Home): string => {
  const about = (readTextSafe(join(project.folder, "CLAUDE.md")) ?? "").replace(COMMENTS, "").slice(0, PROJECT_CHARS);
  const head = `${project.key} (${project.name}, ${project.folder}):\n${about.replace(/\s+/g, " ").trim()}`;
  return domains.length ? `${head}\nIts domains:\n${domains.map(domainLine).join("\n")}` : head;
};

const taskLine = (file: TaskFile): string =>
  `${file.slug}: ${readFileSync(file.path, "utf8").replace(COMMENTS, "").replace(/\s+/g, " ").trim().slice(0, TASK_CHARS)}`;

// The assistant's home folder holds the map of which project owns which subject, which is what routing needs.
const guideOf = (projects: Project[]): string => {
  const home = projects.find((one) => one.key === (SidecarConfig.read().assistant?.project || "meta"));
  const guide = home ? (readTextSafe(join(home.folder, "CLAUDE.md")) ?? "").replace(COMMENTS, "").trim() : "";
  return guide ? `${INSTRUCTION}\n\nHow work is routed here:\n\n${guide}` : INSTRUCTION;
};

const answersOf = (all: Home[]): string[] => [
  ...all.flatMap(({ project, domains }) => (domains.length ? domains.map((one) => one.slug) : [project.key])),
  NONE,
];

const ask = async (files: TaskFile[], all: Home[]): Promise<void> => {
  const prompt = `Projects\n${all.map(projectLine).join("\n\n")}\n\nTasks\n${files.map(taskLine).join("\n\n")}`;
  const text = await Agent.haiku({ prompt, system: guideOf(all.map((one) => one.project)) });
  const answers = answersOf(all);
  for (const line of text.split("\n")) {
    const [, slug, home] = /^[\s*-]*`?([\w.-]+)`?\s*:\s*`?([\w-]+)`?/.exec(line) ?? [];
    const file = files.find((one) => one.slug === slug);
    if (file && home && answers.includes(home.toLowerCase())) known.set(signatureOf(file), home.toLowerCase());
  }
};

const homesOf = async (files: TaskFile[]): Promise<Map<string, string>> => {
  const missing = files.filter((file) => !known.has(signatureOf(file)));
  if (missing.length) {
    const batch = missing.map(signatureOf).join(" ");
    const pending = running.get(batch) ?? ask(missing, homes()).finally(() => running.delete(batch));
    running.set(batch, pending);
    await pending;
  }
  return new Map(
    files.flatMap((file) => {
      const home = known.get(signatureOf(file));
      return home && home !== NONE ? [[file.slug, home]] : [];
    }),
  );
};

const projectOf = (home: string): string | undefined =>
  Domains.all().find((one) => one.slug === home)?.task.project ?? Projects.named(home)?.key;

const of = async (inbox: TaskFile[]): Promise<Partial<Record<string, string>>> => {
  const found = await homesOf(inbox);
  return Object.fromEntries(
    [...found].flatMap(([slug, home]) => {
      const project = projectOf(home);
      return project ? [[slug, project]] : [];
    }),
  );
};

const domainOf = async (file: TaskFile): Promise<string | undefined> => {
  const home = (await homesOf([file])).get(file.slug);
  return home && Domains.all().some((one) => one.slug === home) ? home : undefined;
};

export const DeskRoutes = { domainOf, of };
