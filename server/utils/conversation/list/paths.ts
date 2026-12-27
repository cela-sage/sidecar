import { join } from "node:path";
import { listDir, stemOf } from "../../../../lib/file.ts";
import { Sidecar, configRoot } from "../../../../lib/sidecar/paths.ts";
import { Env } from "../../../../lib/env.ts";

const KEY_LENGTH = 8;

// Claude Code registers one file per live session process here, named by pid.
export const registryHome = (): string => {
  return join(configRoot(), "sessions");
};

export const projectsHome = (): string => {
  return join(configRoot(), "projects");
};

export const folderSlug = (cwd: string): string => {
  return cwd.replace(/[^a-zA-Z0-9]/g, "-");
};

export const tasksHome = (): string => {
  return join(Env.claude.tmpDir, `claude-${process.getuid?.()}`);
};

export const jobsHome = (): string => {
  return join(configRoot(), "jobs");
};

export const artifactListsHome = (): string => {
  return join(configRoot(), "artifacts");
};

const canvasHome = (): string => {
  return join(configRoot(), "canvas");
};

export const teamsHome = (): string => {
  return join(configRoot(), "teams");
};

export const conversationsHome = (): string => {
  return join(Sidecar.home(), "conversations");
};

export const filesOf = (key: string, job: string = key): string[] => {
  return [
    join(jobsHome(), job),
    join(artifactListsHome(), `session-${key}`),
    join(canvasHome(), `session-${key}`),
    join(configRoot(), "tasks", `session-${key}`),
    join(teamsHome(), `session-${key}`),
    join(Sidecar.home(), "versions", key),
    join(conversationsHome(), key),
  ];
};

export const keyOf = (id: string): string => {
  return id.slice(0, KEY_LENGTH).toLowerCase();
};

export const isKey = (value: string): boolean => {
  return /^[0-9a-f]{8}$/.test(value);
};

export const isSessionId = (value: string): boolean => {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
};

export const chatsOf = (keys: Set<string>): string[] => {
  const isTheirs = (id: string): boolean => isSessionId(id) && keys.has(keyOf(id));
  return listDir(projectsHome()).flatMap((slug) =>
    listDir(join(projectsHome(), slug))
      .filter((name) => isTheirs(stemOf(name)))
      .map((name) => join(projectsHome(), slug, name)),
  );
};
