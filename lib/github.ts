import pLimit from "p-limit";
import z from "zod";
import type { PullSeen, PullState } from "../shared/types/pull.ts";
import { filled } from "../shared/utils/filled.ts";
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

const act = async (ref: PullRef, how: PullAct): Promise<void> => void (await run(FLAGS[how], ref));

/** GitHub through the user's own `gh`, so Sidecar holds no key of its own. */
export const Github = { act, pull };
