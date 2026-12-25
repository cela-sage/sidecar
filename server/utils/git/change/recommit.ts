import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";
import { Merge } from "../../review/keep/merge.ts";
import { Contents, type Content } from "../../review/keep/content.ts";
import { GitPlace } from "../place.ts";
import { Git } from "../../../../lib/git.ts";

export interface TextChange {
  path: string;
  was: Content;
  now: Content;
}

export interface HeadChange {
  path: string;
  root: string;
  /** The path as git names it from the root. */
  name: string;
  next: Content;
}

export interface RecommitOptions {
  root: string;
  changes: HeadChange[];
  message: string;
}

const UNDER_WAY = ["MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD", "rebase-merge", "rebase-apply"];
const HISTORY = 50;

const isUnderWay = (own: string): boolean => UNDER_WAY.some((name) => existsSync(join(own, name)));

export interface PastVersion {
  root: string;
  name: string;
  text: string;
}

const wasCommitted = async ({ root, name, text }: PastVersion): Promise<boolean> => {
  const [blob, past] = await Promise.all([
    Git.answer({ args: ["-C", root, "hash-object", "--stdin", "--path", name], input: text }),
    Git.answer({
      args: ["-C", root, "log", `--max-count=${HISTORY}`, "--raw", "--no-abbrev", "--format=", "--", name],
    }),
  ]);
  return blob.isOk && past.isOk && past.stdout.includes(` ${blob.stdout.trim()} `);
};

// The same change made to HEAD's own text, so lines nobody committed stay out of the commit.
const headChangeOf = async ({ path, was, now }: TextChange): Promise<HeadChange | undefined> => {
  const place = await GitPlace.at(dirname(path));
  if (!place || isUnderWay(place.own)) return undefined;
  const { root } = place;
  const name = `${place.prefix}${basename(path)}`;
  const head = await Git.answer({ args: ["-C", root, "cat-file", "--filters", `HEAD:${name}`] });
  if (!head.isOk) return undefined;
  const mine = { text: head.stdout };
  const next = await Merge.of({ mine, base: was, theirs: now });
  if (next) return Contents.isSame(next, mine) ? undefined : { path, root, name, next };
  const isPast = !Contents.isGone(now) && (await wasCommitted({ root, name, text: now.text }));
  return isPast ? { path, root, name, next: now } : undefined;
};

const due = async (changes: readonly TextChange[]): Promise<HeadChange[]> =>
  (await Promise.all(changes.map(headChangeOf))).filter((one) => !!one);

interface Said {
  root: string;
  args: string[];
  env?: Record<string, string>;
  input?: string;
}

const said = async ({ root, args, ...call }: Said): Promise<string> => {
  const { isOk, stderr, stdout } = await Git.answer({ ...call, args: ["-C", root, ...args] });
  if (!isOk) throw new Error(stderr.trim() || `git ${args[0]} failed`);
  return stdout.trim();
};

const modeOf = async (root: string, name: string): Promise<string> =>
  (await said({ root, args: ["ls-tree", "HEAD", "--", name] })).split(" ")[0] || "100644";

const staged = async ({ root, name, next }: HeadChange): Promise<string[]> => {
  if (Contents.isGone(next)) return ["update-index", "--force-remove", "--", name];
  const blob = await said({ root, args: ["hash-object", "-w", "--stdin", "--path", name], input: next.text });
  return ["update-index", "--add", "--cacheinfo", `${await modeOf(root, name)},${blob},${name}`];
};

// Built in an index of its own, so what is staged stays staged, and no hook or signing prompt holds the press.
const commit = async ({ root, changes, message }: RecommitOptions): Promise<string> => {
  const dir = mkdtempSync(join(tmpdir(), "sidecar-index-"));
  const env = { GIT_INDEX_FILE: join(dir, "index") };
  try {
    const head = await said({ root, args: ["rev-parse", "HEAD"] });
    await said({ root, env, args: ["read-tree", head] });
    for (const change of changes) await said({ root, env, args: await staged(change) });
    const tree = await said({ root, env, args: ["write-tree"] });
    const sha = await said({ root, args: ["commit-tree", tree, "-p", head], input: message });
    await said({ root, args: ["update-ref", "-m", `commit: ${message}`, "HEAD", sha, head] });
    await said({ root, args: ["reset", "-q", "--", ...changes.map(({ name }) => name)] });
    return sha;
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
};

export const Recommit = { commit, due };
