import type {
  CodeAsk,
  CodeBlame,
  CodeBranch,
  CodeCommitFile,
  CodeEditAsk,
  CodeLogFilter,
  CodeLogPage,
  CodeOutcome,
  CodePull,
  CodeRef,
  CodeView,
} from "../types/code.ts";
import type { GitLanding } from "../types/git/plan.ts";
import { lines, request, route, type Lines, type RequestOptions, type Streaming } from "./request.ts";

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

/** With no `words` Sidecar writes the message. `sha` is the commit the files were picked on top of. */
export interface CodeCommitAsk {
  files: CodeCommitFile[];
  sha: string;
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

export interface CodeBranchLook {
  branch: string;
  what: CodeAsk;
}

/** `sha` is where the branch stood when the user looked at what would happen. */
export interface CodeBranchAct extends CodeBranchLook {
  sha: string;
}

export interface CodeRenameAsk {
  branch: string;
  name: string;
}

interface CodeCall extends RequestOptions {
  at: CodeAt;
  path?: string;
}

const ask = <T>({ at, path = "", query, ...options }: CodeCall): Promise<T> =>
  request(`${route`/api/code/${at.project}`}${path}`, { ...options, query: { ...query, folder: at.folder } });

/** What the three that can't be taken back would do, and each of them done. */
const branch = {
  act: (at: CodeAt, body: CodeBranchAct): Promise<void> => ask({ at, body, method: "POST", path: "/branch/act" }),
  look: (at: CodeAt, query: CodeBranchLook): Promise<CodeOutcome> => ask({ at, path: "/branch/look", query }),
  open: (at: CodeAt, body: CodeRef): Promise<string> => ask({ at, body, method: "POST", path: "/branch/open" }),
  rebase: (at: CodeAt, name: string): Promise<void> =>
    ask({ at, body: { branch: name }, method: "POST", path: "/branch/rebase" }),
  rename: (at: CodeAt, body: CodeRenameAsk): Promise<void> => ask({ at, body, method: "POST", path: "/branch/rename" }),
};

export const code = {
  blame: (at: CodeAt, query: CodeBlameAsk): Promise<CodeBlame> => ask({ at, path: "/blame", query }),
  branch,
  commit: (at: CodeAt, body: CodeCommitAsk): Promise<GitLanding> => ask({ at, body, method: "POST", path: "/commit" }),
  edit: ({ project }: CodeAt, options: Streaming<CodeEditAsk>): Promise<Lines> =>
    lines(route`/api/code/${project}/edit`, options),
  find: (at: CodeAt, query: CodeFindAsk): Promise<string[]> => ask({ at, path: "/find", query }),
  log: (at: CodeAt, query: CodeLogAsk): Promise<CodeLogPage> => ask({ at, path: "/log", query }),
  pulls: (at: CodeAt): Promise<CodePull[]> => ask({ at, path: "/pulls" }),
  ref: (at: CodeAt, query: CodeRef): Promise<CodeBranch | undefined> => ask({ at, path: "/ref", query }),
  view: (at: CodeAt): Promise<CodeView> => ask({ at }),
};
