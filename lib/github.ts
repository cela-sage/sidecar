import pLimit from "p-limit";
import z from "zod";
import type { CodePull } from "../shared/types/code.ts";
import type { GithubKind, GithubSeen, GithubState } from "../shared/types/github.ts";
import type { PullSeen, PullState } from "../shared/types/pull.ts";
import { filled } from "../shared/utils/filled.ts";
import { GithubLink, type GithubRef } from "../shared/utils/github.ts";
import type { PullAct } from "../shared/utils/press/index.ts";
import { Pulls, type PullRef } from "../shared/utils/pull/index.ts";
import { Command } from "./command.ts";
import { Env } from "./env.ts";
import { Refusal } from "./refusal.ts";

const WAITS_MS = 30_000;
const AT_ONCE = 4;
const FIELDS = "title,url,state,isDraft,mergeable,mergeStateStatus,reviewDecision,statusCheckRollup,mergedAt,closedAt";

const PASSED = new Set(["SUCCESS", "NEUTRAL", "SKIPPED"]);
const WAITING = new Set(["", "EXPECTED", "PENDING"]);

const Check = z.object({ conclusion: z.string().default(""), state: z.string().default("") });

const View = z.object({
  title: z.string(),
  url: z.url(),
  state: z.enum(["OPEN", "CLOSED", "MERGED"]),
  isDraft: z.boolean(),
  mergeable: z.string(),
  mergeStateStatus: z.string(),
  reviewDecision: z.string(),
  statusCheckRollup: z.array(Check),
  mergedAt: z.string().nullish(),
  closedAt: z.string().nullish(),
});
type View = z.output<typeof View>;

const REPO = `query($owner: String!, $name: String!) {
  repository(owner: $owner, name: $name) {
    defaultBranchRef {
      name
      target {
        ... on Commit {
          messageHeadline
          url
          statusCheckRollup {
            state
            contexts(first: 100) {
              nodes {
                ... on CheckRun { name conclusion }
                ... on StatusContext { context state }
              }
            }
          }
        }
      }
    }
    pullRequests(last: 20, orderBy: { field: CREATED_AT, direction: ASC }) {
      nodes { number title url state author { login } }
    }
  }
}`;

const Context = z.object({
  name: z.string().optional(),
  context: z.string().optional(),
  conclusion: z.string().nullish(),
  state: z.string().nullish(),
});

const Repo = z.object({
  data: z.object({
    repository: z.object({
      defaultBranchRef: z
        .object({
          name: z.string(),
          target: z.object({
            messageHeadline: z.string(),
            url: z.url(),
            statusCheckRollup: z
              .object({ state: z.string(), contexts: z.object({ nodes: z.array(Context) }) })
              .nullish(),
          }),
        })
        .nullish(),
      pullRequests: z.object({
        nodes: z.array(
          z.object({
            number: z.number(),
            title: z.string(),
            url: z.url(),
            state: z.string(),
            author: z.object({ login: z.string() }).nullish(),
          }),
        ),
      }),
    }),
  }),
});

const Issue = z.object({
  title: z.string(),
  state: z.string(),
  state_reason: z.string().nullish(),
  pull_request: z.unknown().optional(),
});

const ActionsRun = z.object({ conclusion: z.string().nullish(), name: z.string().nullish(), status: z.string() });

export interface MainSeen {
  branch: string;
  failed: string[];
  state: "failed" | "passed" | "waiting";
  title: string;
  url: string;
}

export interface RepoPull {
  isOpen: boolean;
  number: number;
  title: string;
  url: string;
  by?: string;
}

export interface RepoSeen {
  main?: MainSeen;
  pulls: RepoPull[];
}

const ROLLUPS: Record<string, MainSeen["state"]> = { ERROR: "failed", FAILURE: "failed", SUCCESS: "passed" };

const REVIEWS: Record<string, PullSeen["review"]> = {
  APPROVED: "approved",
  CHANGES_REQUESTED: "changes",
  REVIEW_REQUIRED: "asked",
};

const FLAGS: Record<PullAct, string[]> = {
  close: ["close"],
  merge: ["merge", "--merge"],
  rebase: ["merge", "--rebase"],
  squash: ["merge", "--squash"],
};

const limit = pLimit(AT_ONCE);

const reasonOf = (stderr: string): string => {
  if (stderr.includes("ENOENT")) return "GitHub's own gh isn't installed on this Mac";
  if (stderr.includes("gh auth login")) return "gh isn't signed in to GitHub, so run gh auth login in a terminal";
  return stderr.trim().split("\n").at(-1) || "GitHub didn't answer";
};

const gh = async (args: string[]): Promise<string> => {
  const { isOk, stderr, stdout } = await limit(() =>
    Command.answer(["gh", ...args], {
      env: Env.inherit({ GH_NO_UPDATE_NOTIFIER: "1", GH_PROMPT_DISABLED: "1" }),
      timeoutMs: WAITS_MS,
    }),
  );
  if (!isOk) throw new Refusal(reasonOf(stderr));
  return stdout;
};

const run = async ([act = "", ...flags]: string[], { number, repo }: PullRef): Promise<string> =>
  gh(["pr", act, String(number), "--repo", repo, ...flags]);

const STATES: Record<View["state"], (view: View) => PullState> = {
  CLOSED: () => "closed",
  MERGED: () => "merged",
  OPEN: ({ isDraft }) => (isDraft ? "draft" : "open"),
};

const pull = async (ref: PullRef): Promise<PullSeen> => {
  const view = View.parse(JSON.parse(await run(["view", "--json", FIELDS], ref)));
  const ends = view.statusCheckRollup.map(({ conclusion, state }) => conclusion || state);
  const passed = ends.filter((end) => PASSED.has(end)).length;
  const waiting = ends.filter((end) => WAITING.has(end)).length;
  return {
    at: Date.now(),
    checks: { failed: ends.length - passed - waiting, passed, waiting },
    of: Pulls.nameOf(ref),
    state: STATES[view.state](view),
    title: view.title,
    url: view.url,
    ...filled({
      isBlocked: view.mergeStateStatus === "BLOCKED",
      isConflicted: view.mergeable === "CONFLICTING",
      overAt: view.mergedAt ?? view.closedAt ?? undefined,
      review: REVIEWS[view.reviewDecision],
    }),
  };
};

const hasFailed = ({ conclusion, state }: z.output<typeof Context>): boolean => {
  const end = conclusion || state || "";
  return !PASSED.has(end) && !WAITING.has(end);
};

/** How a repo's main branch and its newest PRs stand, in one question, since it is asked again every few minutes. */
const repo = async (of: string): Promise<RepoSeen> => {
  const [owner = "", name = ""] = of.split("/");
  const said = await gh(["api", "graphql", "-f", `query=${REPO}`, "-f", `owner=${owner}`, "-f", `name=${name}`]);
  const { defaultBranchRef: main, pullRequests } = Repo.parse(JSON.parse(said)).data.repository;
  const pulls = pullRequests.nodes.map(({ author, state, ...one }) => ({
    ...one,
    ...filled({ by: author?.login }),
    isOpen: state === "OPEN",
  }));
  if (!main) return { pulls };
  const { messageHeadline: title, statusCheckRollup: checks, url } = main.target;
  const failed = (checks?.contexts.nodes ?? []).filter(hasFailed).flatMap((one) => one.name ?? one.context ?? []);
  return { main: { branch: main.name, failed, state: ROLLUPS[checks?.state ?? ""] ?? "waiting", title, url }, pulls };
};

const api = async <T>(path: string, shape: z.ZodType<T>): Promise<T> =>
  shape.parse(JSON.parse(await gh(["api", path])));

const STOPPED = new Set(["action_required", "cancelled", "skipped", "stale"]);

const runStateOf = ({ conclusion, status }: z.output<typeof ActionsRun>): GithubState => {
  if (status !== "completed") return "running";
  if (STOPPED.has(conclusion ?? "")) return "stopped";
  return PASSED.has((conclusion ?? "").toUpperCase()) ? "passed" : "failed";
};

const LINKS: Record<GithubKind, (path: string) => Promise<Pick<GithubSeen, "state" | "title">>> = {
  issue: async (path) => {
    const { pull_request: isPull, state, state_reason: why, title } = await api(path, Issue);
    if (isPull) throw new Refusal("That number is a PR, not an issue");
    if (state === "open") return { state, title };
    return { state: why === "not_planned" || why === "duplicate" ? "dropped" : "solved", title };
  },
  run: async (path) => {
    const seen = await api(path, ActionsRun);
    return { state: runStateOf(seen), title: seen.name || "GitHub run" };
  },
};

const link = async (ref: GithubRef): Promise<GithubSeen> => {
  const of = GithubLink.nameOf(ref);
  return { at: Date.now(), kind: ref.kind, of, url: of, ...(await LINKS[ref.kind](`repos/${GithubLink.pathOf(ref)}`)) };
};

const Opened = z.array(
  z.object({
    baseRefName: z.string(),
    headRefName: z.string(),
    isDraft: z.boolean(),
    number: z.number(),
    title: z.string(),
    url: z.url(),
  }),
);

const opened = async (of: string): Promise<CodePull[]> => {
  const said = await gh([
    "pr",
    "list",
    "--repo",
    of,
    "--limit",
    "100",
    "--json",
    "baseRefName,headRefName,isDraft,number,title,url",
  ]);
  return Opened.parse(JSON.parse(said)).map(({ baseRefName: into, headRefName: branch, ...one }) => ({
    branch,
    into,
    ...one,
  }));
};

const Merges = z.object({
  allow_merge_commit: z.boolean().default(true),
  allow_squash_merge: z.boolean().default(false),
});

const mergeWay = async (of: string): Promise<PullAct> => {
  const { allow_merge_commit: canMerge, allow_squash_merge: canSquash } = await api(`repos/${of}`, Merges);
  if (canMerge) return "merge";
  return canSquash ? "squash" : "rebase";
};

const act = async (ref: PullRef, how: PullAct): Promise<void> => void (await run(FLAGS[how], ref));

/** GitHub through the user's own `gh`, so Sidecar holds no key of its own. */
export const Github = { act, api, link, mergeWay, opened, pull, repo };
