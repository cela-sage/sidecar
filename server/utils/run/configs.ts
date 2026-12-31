import { existsSync } from "node:fs";
import { basename, dirname, isAbsolute, join } from "node:path";
import { uniq } from "es-toolkit";
import z from "zod";
import { isDir, listDir, readTextSafe } from "../../../lib/file.ts";
import { Json } from "../../../lib/json.ts";
import { Documents } from "../../db/documents.ts";
import type { RunConfig, RunGroup } from "../../../shared/types/run.ts";
import type { Project } from "../../../shared/types/workstream/state.ts";

const Manifest = z.object({ scripts: z.record(z.string(), z.string()).optional() });
const Own = z.array(z.object({ name: z.string().min(1), command: z.string().min(1), folder: z.string().optional() }));
type Written = Record<string, z.infer<typeof Own>>;

const KIND = "run-configs";

const LOCKS: [string, string][] = [
  ["pnpm-lock.yaml", "pnpm"],
  ["bun.lock", "bun"],
  ["bun.lockb", "bun"],
  ["yarn.lock", "yarn"],
];
// A rule name at the start of a line, never a .PHONY-style special, a pattern rule or a := assignment.
const TARGET = /^([A-Za-z0-9][A-Za-z0-9_.-]*)\s*:(?!=)/gm;

const written = (): Written => Object.fromEntries(Documents.all(KIND, Own).map(({ key, value }) => [key, value]));

const runnerOf = (folder: string): string => LOCKS.find(([lock]) => existsSync(join(folder, lock)))?.[1] ?? "npm";

const scriptsOf = (folder: string, repo: string): RunConfig[] => {
  const scripts = Json.parse(Manifest, readTextSafe(join(folder, "package.json")))?.scripts ?? {};
  const runner = runnerOf(folder);
  return Object.entries(scripts).map(([name, body]) => ({
    id: `package.json:${repo}:${name}`,
    name,
    command: `${runner} run ${name}`,
    shown: body,
    folder,
    source: "package.json",
    repo,
  }));
};

const targetsOf = (folder: string, repo: string): RunConfig[] => {
  const text = readTextSafe(join(folder, "Makefile")) ?? "";
  const names = uniq([...text.matchAll(TARGET)].flatMap(([, name]) => name || []));
  return names.map((name) => ({
    id: `Makefile:${repo}:${name}`,
    name,
    command: `make ${name}`,
    shown: `make ${name}`,
    folder,
    source: "Makefile",
    repo,
  }));
};

const near = (folder: string): RunConfig[] => {
  const repo = basename(folder);
  const found = [...scriptsOf(folder, repo), ...targetsOf(folder, repo)];
  return found.length || dirname(folder) === folder ? found : near(dirname(folder));
};

const reposOf = (root: string): string[] =>
  listDir(root)
    .filter((name) => !name.startsWith(".") && isDir(join(root, name)))
    .sort((a, b) => a.localeCompare(b));

const folderOf = (project: Project, folder?: string): string => {
  if (!folder) return project.folder;
  return isAbsolute(folder) ? folder : join(project.folder, folder);
};

const groupsOf = (project: Project): RunGroup[] => {
  const repos = reposOf(project.folder).flatMap((repo): RunGroup[] => {
    const folder = join(project.folder, repo);
    const scripts = scriptsOf(folder, repo);
    const targets = targetsOf(folder, repo);
    return [
      ...(scripts.length ? [{ source: "package.json" as const, repo, configs: scripts }] : []),
      ...(targets.length ? [{ source: "Makefile" as const, repo, configs: targets }] : []),
    ];
  });
  const theirs = (written()[project.key] ?? []).map((one): RunConfig => ({
    id: `assistant::${one.name}`,
    name: one.name,
    command: one.command,
    shown: one.command,
    folder: folderOf(project, one.folder),
    source: "assistant",
  }));
  return [...repos, ...(theirs.length ? [{ source: "assistant" as const, configs: theirs }] : [])];
};

const find = (project: Project, id: string): RunConfig | undefined =>
  groupsOf(project)
    .flatMap((group) => group.configs)
    .find((one) => one.id === id);

const ownOf = (project: string): z.infer<typeof Own> => Documents.get({ kind: KIND, key: project, schema: Own }) ?? [];

const write = (project: string, entry: { name: string; command: string; folder?: string }): void =>
  Documents.put({
    kind: KIND,
    key: project,
    value: [...ownOf(project).filter((one) => one.name !== entry.name), entry],
  });

const remove = (project: string, name: string): boolean => {
  const own = ownOf(project);
  const kept = own.filter((one) => one.name !== name);
  if (kept.length === own.length) return false;
  Documents.put({ kind: KIND, key: project, value: kept });
  return true;
};

export const RunConfigs = { find, groupsOf, near, remove, write };
