import { join } from "node:path";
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

// One file per session, `session-<key>`, holding artifact slugs a line at a time.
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

/** What a conversation leaves on disk beside its transcripts, where `job` is the folder its job runs in. */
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

// The join every other reader keys on: the first 8 hex of the session uuid.
export const keyOf = (id: string): string => {
  return id.slice(0, KEY_LENGTH).toLowerCase();
};

export const isKey = (value: string): boolean => {
  return /^[0-9a-f]{8}$/.test(value);
};

export const isSessionId = (value: string): boolean => {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
};
