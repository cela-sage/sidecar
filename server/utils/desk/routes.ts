import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import { readTextSafe } from "../../../lib/files.ts";
import { SidecarConfig } from "../../../lib/sidecar/config.ts";
import { RuleStore } from "../../../lib/sidecar/rules.ts";
import type { Project, TaskFile } from "../../../shared/types/task.ts";
import { ProjectFolders } from "../../../shared/utils/project-folders.ts";
import { Workstreams } from "../../../shared/utils/workstream.ts";
import { Agent } from "../models/agent.ts";
import { Projects } from "../projects.ts";
import { Domains } from "../tasks/domains.ts";

const INSTRUCTION =
  "Each task below waits for a home. Pick the one domain it belongs to from the domains listed under each project, or the project itself when it lists no domain, or none when the task says too little to tell.";
const NONE = "none";
const TASK_CHARS = 900;
const PROJECT_CHARS = 500;
const COMMENTS = /<!--[\s\S]*?-->/g;

interface Home {
  project: Project;
  domains: TaskFile[];
}

interface Routing {
  files: TaskFile[];
  project?: string;
}

export interface Filing {
  file: TaskFile;
  cwd?: string;
}

const known = new Map<string, string>();
const running = new Map<string, Promise<void>>();

const keyOf = (file: TaskFile, project = ""): string => {
  const { mtimeMs, size } = statSync(file.path);
  return `${project}|${file.slug}@${size}:${mtimeMs}`;
};

const isLive = ({ task }: TaskFile): boolean => !Workstreams.isArchived(task.state);

const homesIn = (project?: string): Home[] =>
  Projects.list()
    .filter((one) => !project || one.key === project)
    .map((one) => ({ project: one, domains: Domains.all(one.key).filter(isLive) }));

const teamLine = ({ slug, title, task }: TaskFile): string => {
  const owns = RuleStore.ownsOf({ project: task.project ?? "", team: slug });
  return `  - team ${title}${owns ? `, owns ${owns}` : ""}`;
};

const domainLine = (domain: TaskFile): string => {
  const owns =
    RuleStore.ownsOf({ project: domain.task.project ?? "", domain: domain.task.domain }) ?? domain.description;
  const teams = Domains.teamsOf(domain).filter(isLive).map(teamLine);
  return [`- ${domain.slug}: ${domain.title}${owns ? `, owns ${owns}` : ""}`, ...teams].join("\n");
};

const projectLine = ({ project, domains }: Home): string => {
  const about = (readTextSafe(join(project.folder, "CLAUDE.md")) ?? "").replace(COMMENTS, "").slice(0, PROJECT_CHARS);
  const head = `${project.key} (${project.name}, ${project.folder}):\n${about.replace(/\s+/g, " ").trim()}`;
  return domains.length ? `${head}\nIts domains:\n${domains.map(domainLine).join("\n")}` : head;
};

const taskLine = (file: TaskFile): string =>
  `${file.slug}: ${readFileSync(file.path, "utf8").replace(COMMENTS, "").replace(/\s+/g, " ").trim().slice(0, TASK_CHARS)}`;

// The assistant's home folder maps which project owns which subject, which only a route across projects needs.
const systemOf = (project?: string): string => {
  if (project) return INSTRUCTION;
  const home = Projects.list().find((one) => one.key === (SidecarConfig.read().assistant?.project || "meta"));
  const guide = home ? (readTextSafe(join(home.folder, "CLAUDE.md")) ?? "").replace(COMMENTS, "").trim() : "";
  return guide ? `${INSTRUCTION}\n\nHow work is routed here:\n\n${guide}` : INSTRUCTION;
};

const shapeOf = (files: TaskFile[], homes: Home[]) =>
  z.object({
    routes: z.array(
      z.object({
        task: z.enum(files.map(({ slug }) => slug)),
        home: z.enum([
          ...homes.flatMap(({ project, domains }) =>
            domains.length ? domains.map(({ slug }) => slug) : [project.key],
          ),
          NONE,
        ]),
      }),
    ),
  });

const ask = async ({ files, project }: Routing): Promise<void> => {
  const homes = homesIn(project);
  const prompt = `Projects\n${homes.map(projectLine).join("\n\n")}\n\nTasks\n${files.map(taskLine).join("\n\n")}`;
  const { routes } = await Agent.haikuShaped({ prompt, system: systemOf(project), shape: shapeOf(files, homes) });
  for (const { task, home } of routes) {
    const file = files.find((one) => one.slug === task);
    if (file) known.set(keyOf(file, project), home);
  }
};

const routed = async ({ files, project }: Routing): Promise<Map<string, string>> => {
  const missing = files.filter((file) => !known.has(keyOf(file, project)));
  if (missing.length) {
    const batch = missing.map((file) => keyOf(file, project)).join(" ");
    const pending = running.get(batch) ?? ask({ files: missing, project }).finally(() => running.delete(batch));
    running.set(batch, pending);
    await pending;
  }
  return new Map(
    files.flatMap((file) => {
      const home = known.get(keyOf(file, project));
      return home && home !== NONE ? [[file.slug, home]] : [];
    }),
  );
};

const projectOf = (home: string): string | undefined =>
  Domains.all().find((one) => one.slug === home)?.task.project ?? Projects.named(home)?.key;

const of = async (inbox: TaskFile[]): Promise<Partial<Record<string, string>>> => {
  const found = await routed({ files: inbox });
  return Object.fromEntries(
    [...found].flatMap(([slug, home]) => {
      const project = projectOf(home);
      return project ? [[slug, project]] : [];
    }),
  );
};

// A shell sits in the project it works on, so only one in no project's folder routes across every project.
const domainOf = async ({ file, cwd }: Filing): Promise<string | undefined> => {
  const project = cwd ? ProjectFolders.holding(Projects.list(), cwd)?.key : undefined;
  const home = (await routed({ files: [file], ...(project ? { project } : {}) })).get(file.slug);
  return home && Domains.all().some((one) => one.slug === home) ? home : undefined;
};

export const DeskRoutes = { domainOf, of };
