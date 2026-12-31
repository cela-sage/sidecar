import { setTimeout as sleep } from "node:timers/promises";
import { orderBy, sortBy } from "es-toolkit";
import z from "zod";
import { Github } from "../../lib/github.ts";
import { Pace } from "../../lib/pace.ts";
import { Refusal } from "../../lib/refusal.ts";
import { filled } from "../../shared/utils/filled.ts";
import { Pulls, type PullRef } from "../../shared/utils/pull/index.ts";

export interface ShipSeen {
  title: string;
  isClosed?: boolean;
  out?: string;
}

interface Merge {
  repo: string;
  commit: string;
  at: string;
  isOnMain: boolean;
}

interface Shown {
  releases: Release[];
  deployments: Deployment[];
  main: string;
  checks: Check[];
}

const MINUTE = 60_000;
const SOON = { every: 2 * MINUTE, until: 120 * MINUTE };
const LATER_MS = 10 * MINUTE;
const LATELY_MS = 90 * 24 * 60 * MINUTE;
const LIVE = /^(production|prod|live|github-pages)\b/i;
const PUTS_LIVE = /\b(deploy\w*|publish\w*|live|production|pages)\b/i;
const ELSEWHERE = /preview|staging/i;

const Pull = z.object({
  base: z.object({ ref: z.string(), repo: z.object({ default_branch: z.string() }) }),
  merge_commit_sha: z.string().nullish(),
  merged_at: z.string().nullish(),
  state: z.string(),
  title: z.string(),
});
const Release = z.object({
  draft: z.boolean(),
  html_url: z.url(),
  name: z.string().nullish(),
  prerelease: z.boolean(),
  published_at: z.string().nullish(),
  tag_name: z.string(),
});
const Deployment = z.object({ created_at: z.string(), environment: z.string(), id: z.number(), sha: z.string() });
const Status = z.object({ environment_url: z.string().nullish(), state: z.string() });
const Check = z.object({ conclusion: z.string().nullish(), name: z.string() });
const Checks = z.object({ check_runs: z.array(Check) });
const Compared = z.object({ status: z.string() });

type Release = z.output<typeof Release>;
type Deployment = z.output<typeof Deployment>;
type Check = z.output<typeof Check>;

const seen = new Map<string, ShipSeen>();
const held = new Map<string, number>();
const following = Pace.shared();
const looking = Pace.shared<ShipSeen>();

const refOf = (of: string): PullRef => {
  const ref = Pulls.refOf(of);
  if (!ref) throw new Refusal(`${of} is no PR: name one as owner/repo#64`, 2);
  return ref;
};

const isLately = (at: string): boolean => Date.now() - Date.parse(at) < LATELY_MS;

const releasesOf = async (repo: string): Promise<Release[]> => {
  const releases = await Github.api(`repos/${repo}/releases?per_page=20`, z.array(Release));
  return releases.filter(({ draft, prerelease }) => !draft && !prerelease);
};

const deploymentsOf = async (repo: string): Promise<Deployment[]> => {
  const deployments = await Github.api(`repos/${repo}/deployments?per_page=20`, z.array(Deployment));
  return deployments.filter(({ created_at: at, environment }) => LIVE.test(environment) && isLately(at));
};

const checksOf = async (repo: string, at: string): Promise<Check[]> => {
  const { check_runs: runs } = await Github.api(`repos/${repo}/commits/${at}/check-runs?per_page=100`, Checks);
  return runs.filter(({ name }) => PUTS_LIVE.test(name) && !ELSEWHERE.test(name));
};

const holds = async ({ commit, repo }: Merge, at: string): Promise<boolean> => {
  const { status } = await Github.api(
    `repos/${repo}/compare/${commit}...${encodeURIComponent(at)}?per_page=1&page=2`,
    Compared,
  );
  return status === "ahead" || status === "identical";
};

const releasedIn = async (merge: Merge, releases: Release[]): Promise<string | undefined> => {
  const later = releases.filter(({ published_at: at }) => at && at > merge.at);
  for (const { html_url: url, name, tag_name: tag } of sortBy(later, ["published_at"]))
    if (await holds(merge, tag)) return `is out in ${name || tag}, ${url}`;
  return undefined;
};

const liveSince = async (merge: Merge, deployments: Deployment[]): Promise<string | undefined> => {
  const later = deployments.filter(({ created_at: at }) => at > merge.at);
  for (const { id, sha } of orderBy(later, ["created_at"], ["desc"])) {
    const path = `repos/${merge.repo}/deployments/${id}/statuses?per_page=1`;
    const [status] = await Github.api(path, z.array(Status));
    if (status?.state !== "success" || !(await holds(merge, sha))) continue;
    return ["is live", ...(status.environment_url ? [status.environment_url] : [])].join(", ");
  }
  return undefined;
};

const passedAt = (checks: Check[]): string | undefined => {
  const passed = checks.find(({ conclusion }) => conclusion === "success");
  return passed && `is live, by what “${passed.name}” says on GitHub`;
};

const putLive = async (merge: Merge, { checks, main }: Shown): Promise<string | undefined> => {
  const own = merge.isOnMain ? passedAt(await checksOf(merge.repo, merge.commit)) : undefined;
  const now = passedAt(checks);
  return own ?? (now && (await holds(merge, main)) ? now : undefined);
};

const outOf = async (merge: Merge, shown: Shown): Promise<string | undefined> => {
  const released = await releasedIn(merge, shown.releases);
  if (released || shown.releases.some(({ published_at: at }) => at && isLately(at))) return released;
  return (await liveSince(merge, shown.deployments)) ?? putLive(merge, shown);
};

const read = async (of: string): Promise<ShipSeen> => {
  const { number, repo } = refOf(of);
  const {
    base,
    merge_commit_sha: commit,
    merged_at: at,
    state,
    title,
  } = await Github.api(`repos/${repo}/pulls/${number}`, Pull);
  const main = base.repo.default_branch;
  const [releases, deployments, checks] = await Promise.all([
    releasesOf(repo),
    deploymentsOf(repo),
    checksOf(repo, main),
  ]);
  if (!releases.length && !deployments.length && !checks.length)
    throw new Refusal(
      `GitHub shows no release and nothing that puts ${repo} live, so it can't say when ${of} is out. Look where the user uses it, or wait for the command that puts it out`,
      2,
    );
  const merge = commit && at ? { at, commit, isOnMain: base.ref === main, repo } : undefined;
  const out = merge && (await outOf(merge, { checks, deployments, main, releases }));
  const now = { title, ...filled({ isClosed: state === "closed" && !merge, out }) };
  seen.set(of, now);
  return now;
};

const look = (of: string): Promise<ShipSeen> => looking(of, () => read(of));

const last = (of: string): ShipSeen | undefined => seen.get(of);

const isOver = (of: string): boolean => !!last(of)?.out || !!last(of)?.isClosed;

const keepLooking = async (of: string): Promise<void> => {
  const from = Date.now();
  while (held.get(of) && !isOver(of)) {
    await look(of).catch((error: unknown) => console.error(`[ship] ${of} was not read`, error));
    if (!isOver(of)) await sleep(Date.now() - from < SOON.until ? SOON.every : LATER_MS, undefined, { ref: false });
  }
};

/** Someone waits for it to be out, so it is looked at for as long as that takes. */
const hold = (of: string): (() => void) => {
  held.set(of, (held.get(of) ?? 0) + 1);
  void following(of, () => keepLooking(of));
  return () => void held.set(of, (held.get(of) ?? 1) - 1);
};

/** Whether a merged PR has reached the people who use it, by a release or the live page that holds its commit. */
export const ShipLooks = { hold, last, view: look };
