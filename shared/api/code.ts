import type { CodeBlame, CodeLogFilter, CodeLogPage, CodePull, CodeView } from "../types/code.ts";
import type { GitLanding } from "../types/git/plan.ts";
import { request, route, type RequestOptions } from "./request.ts";

export interface CodeAt {
  folder: string;
  project: string;
}

/** With no `rev` it is the file as it is on disk in `tree`. */
export interface CodeBlameAsk {
  path: string;
  tree: string;
  rev?: string;
}

/** With no `words` Sidecar writes the message. */
export interface CodeCommitAsk {
  isPush: boolean;
  paths: string[];
  tree: string;
  words: string;
}

export interface CodeFindAsk {
  hasFolders?: boolean;
  text: string;
  tree: string;
}

export interface CodeLogAsk extends CodeLogFilter {
  isAll?: boolean;
  skip?: number;
  tip?: string[];
}

interface CodeCall extends RequestOptions {
  at: CodeAt;
  path?: string;
}

const ask = <T>({ at, path = "", query, ...options }: CodeCall): Promise<T> =>
  request(`${route`/api/code/${at.project}`}${path}`, { ...options, query: { ...query, folder: at.folder } });

export const code = {
  blame: (at: CodeAt, query: CodeBlameAsk): Promise<CodeBlame> => ask({ at, path: "/blame", query }),
  commit: (at: CodeAt, body: CodeCommitAsk): Promise<GitLanding> => ask({ at, body, method: "POST", path: "/commit" }),
  find: (at: CodeAt, query: CodeFindAsk): Promise<string[]> => ask({ at, path: "/find", query }),
  log: (at: CodeAt, query: CodeLogAsk): Promise<CodeLogPage> => ask({ at, path: "/log", query }),
  merge: (at: CodeAt, branch: string): Promise<void> => ask({ at, body: { branch }, method: "POST", path: "/merge" }),
  pulls: (at: CodeAt): Promise<CodePull[]> => ask({ at, path: "/pulls" }),
  view: (at: CodeAt): Promise<CodeView> => ask({ at }),
};
