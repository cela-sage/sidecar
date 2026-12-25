#!/usr/bin/env -S node --experimental-strip-types
import { execFileSync } from "node:child_process";
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  rmSync,
  statSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, isAbsolute, join, normalize } from "node:path";
import { orderBy } from "es-toolkit";
import z from "zod";
import { mtimeOf, readTextSafe } from "../../lib/file.ts";
import { Json } from "../../lib/json.ts";
import { Sidecar } from "../../lib/sidecar/paths.ts";
import { errorText, lines } from "../../lib/text.ts";
import {
  applyEdit,
  receiptsOf,
  turnsOf,
  type FileTouch,
  type ParsedTurn,
} from "../utils/conversation/turn/receipts.ts";
import { identityOf, transcriptOf } from "../utils/conversation/list/transcripts.ts";
import { planOf, storePath } from "../utils/version/plan.ts";
import type {
  BaselineOrigin,
  ConversationVersions,
  DiffGap,
  DiffTarget,
  FileDiff,
  FilePair,
  FileVersion,
  RestoreResult,
  VersionContent,
} from "../../shared/types/version.ts";
import { shortSha } from "../../shared/utils/text.ts";
import { Env } from "../../lib/env.ts";

const LOCK_STALE_MS = 60_000;

interface IndexedFile {
  baseline: BaselineOrigin;
  // The commit before this file's first version, which holds its baseline when one was recorded.
  base?: string;
  skipped?: string;
  versions: FileVersion[];
}

interface StoreIndex {
  key: string;
  id: string;
  size: number;
  turns: number;
  bytes: number;
  capped?: boolean;
  files: Record<string, IndexedFile>;
}

const storeHome = (): string => {
  return join(Sidecar.home(), "versions");
};

const storeDir = (key: string): string => {
  return join(storeHome(), key);
};

const treeDir = (key: string): string => {
  return join(storeDir(key), "tree");
};

const git = (key: string, args: string[]): string => {
  return execFileSync("git", args, { cwd: treeDir(key), encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
};

const FileVersionShape = z.object({
  path: z.string(),
  turn: z.number(),
  at: z.number(),
  by: z.string(),
  sha: z.string(),
  bytes: z.number(),
  added: z.number(),
  removed: z.number(),
  created: z.boolean().optional(),
  deleted: z.boolean().optional(),
});

const StoreIndexShape = z.object({
  key: z.string(),
  id: z.string(),
  size: z.number(),
  turns: z.number(),
  bytes: z.number(),
  capped: z.boolean().optional(),
  files: z.record(
    z.string(),
    z.object({
      baseline: z.enum(["absent", "exact", "reconstructed", "unknown"]),
      base: z.string().optional(),
      skipped: z.string().optional(),
      versions: z.array(FileVersionShape),
    }),
  ),
}) satisfies z.ZodType<StoreIndex>;

const readIndex = (key: string): StoreIndex | undefined => {
  const file = join(storeDir(key), "index.json");
  if (!existsSync(file)) return undefined;
  const read = StoreIndexShape.safeParse(Json.of(readTextSafe(file)));
  if (!read.success) {
    console.error(
      `[versions] the index of ${key} does not parse, so its store is rebuilt: ${read.error.issues[0]?.message}`,
    );
  }
  return read.data;
};

const writeIndex = (index: StoreIndex): void => {
  mkdirSync(storeDir(index.key), { recursive: true });
  writeFileSync(join(storeDir(index.key), "index.json"), JSON.stringify(index));
};

// A browser polling two panels and a rebuild from the CLI would otherwise share one git index.
const withLock = <T>(key: string, run: () => T): T => {
  const path = join(storeDir(key), "lock");
  mkdirSync(storeDir(key), { recursive: true });
  for (let attempt = 0; ; attempt++) {
    try {
      closeSync(openSync(path, "wx"));
      break;
    } catch {
      const age = Date.now() - (mtimeOf(path) ?? 0);
      if (age > LOCK_STALE_MS) unlinkSync(path);
      else if (attempt > 200) throw new Error(`version store for ${key} is locked`);
      else Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
  try {
    return run();
  } finally {
    try {
      rmSync(path, { force: true });
    } catch (error) {
      console.error(`[versions] could not release the lock of ${key}: ${errorText(error)}`);
    }
  }
};

// 256 is the lowest gc.auto git honours, so a store packs at a few hundred loose objects, not 6700.
const init = (key: string): void => {
  rmSync(storeDir(key), { recursive: true, force: true });
  mkdirSync(treeDir(key), { recursive: true });
  git(key, ["init", "-q", "-b", "main", "--template="]);
  git(key, ["config", "user.name", "sidecar"]);
  git(key, ["config", "user.email", "sidecar@local"]);
  git(key, ["config", "core.autocrlf", "false"]);
  git(key, ["config", "gc.auto", "256"]);
  git(key, ["config", "gc.autoDetach", "false"]);
};

// Forced: a .gitignore the conversation wrote is mirrored too, and must not hide the store's own files.
const commit = (key: string, { message, by, at }: { message: string; by: string; at: number }): void => {
  const stamp = new Date(at).toISOString();
  git(key, ["add", "-A", "-f", "."]);
  execFileSync(
    "git",
    ["commit", "-q", "--allow-empty", "-m", message, "--author", `${by || "session"} <sidecar@local>`],
    {
      cwd: treeDir(key),
      encoding: "utf8",
      env: Env.inherit({ GIT_AUTHOR_DATE: stamp, GIT_COMMITTER_DATE: stamp }),
    },
  );
};

/* The mirror follows whatever the transcript last said a path was, and a path can be a file in one
   turn and a directory in the next. Either shape blocks the other: rm on a directory throws EISDIR
   and mkdir under a file throws ENOTDIR, and one such path aborted the whole build. */
const clearShape = (root: string, target: string): void => {
  if (statSync(target, { throwIfNoEntry: false })?.isDirectory()) rmSync(target, { force: true, recursive: true });
  for (let dir = dirname(target); dir.startsWith(root) && dir !== root; dir = dirname(dir)) {
    const found = statSync(dir, { throwIfNoEntry: false });
    if (!found) continue;
    if (found.isDirectory()) break;
    rmSync(dir, { force: true });
  }
};

const put = ({ key, path, content }: { key: string; path: string; content?: string }): void => {
  const root = treeDir(key);
  const target = join(root, storePath(path));
  clearShape(root, target);
  if (typeof content !== "string") {
    rmSync(target, { force: true, recursive: true });
    return;
  }
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, content);
};

const userGit = (cwd: string, args: string[]): string => {
  return execFileSync("git", ["-C", cwd, ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
};

// The transcript never sees a shell write, so a tracked file's own history is the honest starting point.
const trackedBaseline = ({ path, at }: { path: string; at: number }): { content: string; sha: string } | undefined => {
  const dir = dirname(path);
  let root: string;
  try {
    root = userGit(dir, ["rev-parse", "--show-toplevel"]).trim();
  } catch {
    return undefined;
  }
  if (!root) return undefined;
  let prefix: string;
  try {
    prefix = userGit(dir, ["rev-parse", "--show-prefix"]).trim();
  } catch {
    return undefined;
  }
  const rel = `${prefix}${basename(path)}`;
  let sha: string;
  try {
    sha = userGit(root, ["rev-list", "-1", `--before=${new Date(at).toISOString()}`, "HEAD"]).trim();
  } catch {
    return undefined;
  }
  if (!sha) return undefined;
  try {
    return { content: userGit(root, ["show", `${sha}:${rel}`]), sha };
  } catch {
    return undefined;
  }
};

const replay = (content: string, touches: FileTouch[]): string | undefined => {
  let next: string | undefined = content;
  for (const touch of touches) {
    if (touch.kind === "delete") return undefined;
    const unwritten: string | undefined = touch.created ? "" : next;
    const pre: string | undefined = typeof touch.prior === "string" ? touch.prior : unwritten;
    if (touch.kind === "write") next = typeof touch.content === "string" ? touch.content : pre;
    else if (!touch.edit || typeof pre !== "string") next = pre;
    else next = applyEdit(pre, touch.edit) ?? pre;
  }
  return next;
};

// Cumulative: a git-reconstructed baseline only patches the turn that found it, so later turns replay the whole chain.
const touchesUpTo = ({ turns, turn, path }: { turns: ParsedTurn[]; turn: number; path: string }): FileTouch[] => {
  const out: FileTouch[] = [];
  for (const one of turns) {
    if (one.receipt.turn > turn) break;
    out.push(...one.touches.filter((t) => t.path === path));
  }
  return out;
};

// An incremental run rewrites the last turn seen, which may have been open, and keeps the attribution of versions it is not re-committing.
const build = (key: string): StoreIndex => {
  const ref = transcriptOf(key);
  const empty: StoreIndex = { key, id: "", size: 0, turns: 0, bytes: 0, files: {} };
  if (!ref) return empty;
  const known = readIndex(key);
  if (known && known.id === ref.id && known.size === ref.size && existsSync(treeDir(key))) return known;

  const { turns } = turnsOf({ key });
  const plan = planOf(turns);
  const who = identityOf(ref).names[0] || key;
  const fresh = !known || known.id !== ref.id || known.turns > plan.plans.length || !existsSync(treeDir(key));
  if (fresh) init(key);
  const reopened = fresh ? 0 : known.turns;
  const isStored = (path: string): boolean => existsSync(join(treeDir(key), storePath(path)));

  const marks = new Map<string, Map<number, { by: string; deleted?: true }>>();
  const gitBaselines = new Map<string, string>();
  for (const turn of plan.plans) {
    const gitBases: { path: string; content: string; sha: string }[] = [];
    for (const file of turn.files) {
      if (plan.baselines.get(file.path) === "unknown") {
        const found = trackedBaseline({ path: file.path, at: turn.at });
        if (found) {
          plan.baselines.set(file.path, "reconstructed");
          gitBaselines.set(file.path, found.content);
          gitBases.push({ path: file.path, ...found });
        }
      }
      if (typeof file.content !== "string" && gitBaselines.has(file.path)) {
        file.content = replay(gitBaselines.get(file.path)!, touchesUpTo({ turns, turn: turn.turn, path: file.path }));
      }
      const byTurn = marks.get(file.path) || new Map<number, { by: string; deleted?: true }>();
      byTurn.set(turn.turn, { by: file.by || who, deleted: typeof file.content === "string" ? undefined : true });
      marks.set(file.path, byTurn);
    }
    if (turn.turn < reopened) continue;
    // A reopened turn's earlier files already sit in the store, and baselining them again would undo them.
    const isNew = (file: { path: string }): boolean => turn.turn !== reopened || !isStored(file.path);
    const baselines = turn.baselines.filter(isNew);
    const gitNew = gitBases.filter(isNew);
    if (baselines.length) {
      for (const file of baselines) put({ key, path: file.path, content: file.content });
      commit(key, { message: `baseline before turn ${turn.turn}`, by: who, at: turn.at });
    }
    if (gitNew.length) {
      for (const file of gitNew) put({ key, path: file.path, content: file.content });
      commit(key, {
        message: `baseline before turn ${turn.turn} from git ${shortSha(gitNew[0]!.sha)}`,
        by: who,
        at: turn.at,
      });
    }
    if (!turn.files.length) continue;
    for (const file of turn.files) put({ key, path: file.path, content: file.content });
    commit(key, { message: `turn ${turn.turn}`, by: turn.by || who, at: turn.at });
  }

  const index: StoreIndex = {
    key,
    id: ref.id,
    size: ref.size,
    turns: plan.plans.length,
    bytes: dirBytes(treeDir(key)),
    capped: plan.capped,
    files: {},
  };
  for (const [path, source] of plan.baselines) index.files[path] = { baseline: source, versions: [] };
  for (const [path, reason] of plan.skipped)
    index.files[path] = { baseline: plan.baselines.get(path) || "unknown", skipped: reason, versions: [] };
  hydrate({ key, index, plans: plan.plans, marks, who });
  writeIndex(index);
  return index;
};

type Marks = Map<string, Map<number, { by: string; deleted?: true }>>;

// A conversation that has not written anything yet has a store with no commit, and so no versions.
const hasCommit = (key: string): boolean => {
  try {
    execFileSync("git", ["rev-parse", "--verify", "-q", "HEAD"], { cwd: treeDir(key), stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};

// One `git log --numstat` beats a diff per version, and a rebuild mid-turn commits that turn again, which must stay one version.
const hydrate = ({
  key,
  index,
  plans,
  marks,
  who,
}: {
  key: string;
  index: StoreIndex;
  plans: { turn: number; at: number }[];
  marks: Marks;
  who: string;
}): void => {
  if (!hasCommit(key)) return;
  const log = git(key, ["log", "--reverse", "--numstat", "--format=%x00%H %s", "--no-renames"]);
  const at = new Map(plans.map((one) => [one.turn, one.at]));
  const parentOf = new Map<string, string>();
  const turnStart = new Map<string, string>();
  let turn = 0;
  let sha = "";
  let prev = EMPTY_TREE;
  for (const line of log.split("\n")) {
    if (line.startsWith("\0")) {
      const [head, ...rest] = line.slice(1).split(" ");
      if (sha) prev = sha;
      sha = head || "";
      parentOf.set(sha, prev);
      const match = /^turn (\d+)$/.exec(rest.join(" "));
      turn = match ? Number(match[1]) : 0;
      continue;
    }
    if (!turn || !line.trim()) continue;
    const [added, removed, file] = line.split("\t");
    if (!file) continue;
    const path = "/" + file;
    const entry = index.files[path] || { baseline: "unknown", versions: [] };
    const mark = marks.get(path)?.get(turn);
    const last = entry.versions.at(-1);
    if (last?.turn === turn) {
      const [net = "", gone = ""] = git(key, ["diff", "--numstat", turnStart.get(path)!, sha, "--", file]).split("\t");
      Object.assign(last, {
        sha,
        by: mark?.by || last.by,
        bytes: blobBytes({ key, sha, file }),
        added: Number(net) || 0,
        removed: Number(gone) || 0,
        deleted: mark?.deleted,
      });
      continue;
    }
    if (!entry.versions.length) entry.base = parentOf.get(sha);
    turnStart.set(path, parentOf.get(sha) || EMPTY_TREE);
    entry.versions.push({
      path,
      turn,
      at: at.get(turn) || 0,
      by: mark?.by || who,
      sha,
      bytes: blobBytes({ key, sha, file }),
      added: Number(added) || 0,
      removed: Number(removed) || 0,
      created: !entry.versions.length && entry.baseline === "absent" ? true : undefined,
      deleted: mark?.deleted,
    });
    index.files[path] = entry;
  }
};

const blobBytes = ({ key, sha, file }: { key: string; sha: string; file: string }): number => {
  try {
    return Number(git(key, ["cat-file", "-s", `${sha}:${file}`]).trim()) || 0;
  } catch {
    return 0;
  }
};

const dirBytes = (dir: string): number => {
  try {
    return Number(execFileSync("du", ["-sk", dir], { encoding: "utf8" }).split("\t")[0]) * 1024;
  } catch {
    return 0;
  }
};

// The store is a cache: every byte of it is rebuildable from the transcript, so dropping the
// coldest conversations costs nothing but the next rebuild.
const prune = (keep: number): { kept: string[]; dropped: string[]; bytes: number } => {
  let keys: string[];
  try {
    keys = readdirSync(storeHome());
  } catch {
    return { kept: [], dropped: [], bytes: 0 };
  }
  const stores = keys.map((key) => ({ key, at: mtimeOf(join(storeDir(key), "index.json")) ?? 0 }));
  const ranked = orderBy(stores, ["at"], ["desc"]);
  const dropped = ranked.slice(keep).map((one) => one.key);
  for (const key of dropped) rmSync(storeDir(key), { recursive: true, force: true });
  const kept = ranked.slice(0, keep).map((one) => one.key);
  let bytes = 0;
  for (const key of kept) bytes += dirBytes(storeDir(key));
  return { kept, dropped, bytes };
};

const versionsOf = (index: StoreIndex, path?: string): ConversationVersions => {
  const entries = Object.entries(index.files).filter(([one]) => !path || one === path);
  return {
    key: index.key,
    turns: index.turns,
    bytes: index.bytes,
    capped: index.capped,
    files: entries
      .filter(([, file]) => file.versions.length || file.skipped || file.baseline === "unknown")
      .map(([one, file]) => ({ path: one, baseline: file.baseline, versions: file.versions, skipped: file.skipped })),
  };
};

interface At {
  key: string;
  index: StoreIndex;
  path: string;
  turn: number;
}

interface Range extends Omit<At, "turn"> {
  from: number;
  to: DiffTarget;
}

const versionAt = ({ index, path, turn }: Omit<At, "key">): FileVersion | undefined => {
  const versions = index.files[path]?.versions || [];
  let found: FileVersion | undefined;
  for (const version of versions) if (version.turn <= turn) found = version;
  return found;
};

const show = ({ key, index, path, turn }: At): VersionContent => {
  const entry = index.files[path];
  const version = versionAt({ index, path, turn });
  if (!version) {
    const unresolved: DiffGap = entry?.baseline === "unknown" ? "unknown-baseline" : "unresolved-target";
    const reason: DiffGap = entry?.skipped ? "skipped" : unresolved;
    return { path, turn, found: false, reason };
  }
  try {
    return { path, turn: version.turn, found: true, content: git(key, ["show", `${version.sha}:${storePath(path)}`]) };
  } catch {
    return { path, turn: version.turn, found: false, reason: "missing-content" };
  }
};

const resolveTarget = ({ index, path, from, to }: Omit<Range, "key">): FileVersion | undefined => {
  const versions = index.files[path]?.versions || [];
  if (to === "head") return versions[versions.length - 1];
  if (to === "next") return versions.find((one) => one.turn > from);
  return versionAt({ index, path, turn: to });
};

// Unknown baselines are checked before the missing target, so an empty patch never reads as unchanged.
// Both sides on one commit is the one real no-change.
const diff = ({ key, index, path, from, to }: Range): FileDiff => {
  const entry = index.files[path];
  const gap = (reason: DiffGap): FileDiff => ({ path, from, to, computed: false, reason });
  if (entry?.skipped) return gap("skipped");
  const b = resolveTarget({ index, path, from, to });
  const a = versionAt({ index, path, turn: from });
  if (!a && entry?.baseline === "unknown") return gap("unknown-baseline");
  if (!b) return gap(entry?.versions.length ? "unresolved-target" : "missing-content");
  if (a && a.sha === b.sha) return { path, from, to, computed: true, patch: "", added: 0, removed: 0 };
  const left = a ? a.sha : baseOf({ key, index, path });
  const file = storePath(path);
  const patch = git(key, ["diff", "--no-prefix", left, b.sha, "--", file]);
  const [added, removed] = patch
    ? git(key, ["diff", "--numstat", left, b.sha, "--", file]).split("\t").map(Number)
    : [];
  return { path, from, to, computed: true, patch, added: added || 0, removed: removed || 0 };
};

// Same two sides as `diff`, handed over whole so a reader can lay them side by side.
const pair = ({ key, index, path, from, to }: Range): FilePair => {
  const entry = index.files[path];
  const gap = (reason: DiffGap): FilePair => ({ path, from, to, computed: false, reason });
  if (entry?.skipped) return gap("skipped");
  const b = resolveTarget({ index, path, from, to });
  const a = versionAt({ index, path, turn: from });
  if (!a && entry?.baseline === "unknown") return gap("unknown-baseline");
  if (!b) return gap(entry?.versions.length ? "unresolved-target" : "missing-content");
  const file = storePath(path);
  // A side the file is missing from, created or deleted, reads as empty rather than failing the pair.
  const at = (rev: string): string => contentAt({ key, rev, file }) ?? "";
  return { path, from, to, computed: true, original: at(a ? a.sha : baseOf({ key, index, path })), current: at(b.sha) };
};

const EMPTY_TREE = "4b825dc642cb6eb9a060e54bf8d69288fbee4904";

const contentAt = ({ key, rev, file }: { key: string; rev: string; file: string }): string | undefined => {
  try {
    execFileSync("git", ["cat-file", "-e", `${rev}:${file}`], { cwd: treeDir(key), stdio: "ignore" });
  } catch {
    return undefined;
  }
  return git(key, ["show", `${rev}:${file}`]);
};

// An index written before `base` was recorded falls back to the first version's parent.
const baseOf = ({ key, index, path }: Omit<At, "turn">): string => {
  const entry = index.files[path];
  const first = entry?.versions[0];
  if (entry?.base) return entry.base;
  if (!first) return EMPTY_TREE;
  try {
    return git(key, ["rev-parse", "--verify", `${first.sha}^`]).trim();
  } catch {
    return EMPTY_TREE;
  }
};

// Every turn before a file's first version stands on its baseline, so "before turn 1" is restorable.
const standing = ({ key, index, path, turn }: At): { turn: number; content: string } | { reason: string } => {
  const entry = index.files[path];
  const first = entry?.versions[0];
  if (!entry || !first) return { reason: "no version of this file in the store" };
  const file = storePath(path);
  const version = versionAt({ index, path, turn });
  if (!version) {
    const content = contentAt({ key, rev: baseOf({ key, index, path }), file });
    if (typeof content === "string") return { turn: first.turn - 1, content };
    return {
      reason:
        entry.baseline === "unknown"
          ? `what it looked like before turn ${first.turn} was never recorded`
          : `it did not exist before turn ${first.turn}`,
    };
  }
  if (version.deleted) return { reason: `it was deleted by the end of turn ${version.turn}` };
  const content = contentAt({ key, rev: version.sha, file });
  return typeof content === "string"
    ? { turn: version.turn, content }
    : { reason: "that turn has no version of this file" };
};

const restore = ({ key, index, path, turn, force }: At & { force?: boolean }): RestoreResult => {
  const refuse = (reason: string): RestoreResult => ({ path, turn, restored: false, forceable: false, reason });
  if (!isAbsolute(path) || normalize(path) !== path) return refuse("path is not a plain absolute path");
  const target = standing({ key, index, path, turn });
  if ("reason" in target) return refuse(target.reason);
  if (!existsSync(dirname(path))) return refuse("the parent directory no longer exists");
  const onDisk = existsSync(path);
  const held = onDisk ? heldTurn({ key, index, path }) : undefined;
  if (!force && onDisk && !held) {
    return {
      path,
      turn,
      restored: false,
      forceable: true,
      reason: "the file on disk holds work this conversation never wrote, so restoring would overwrite it",
    };
  }
  writeFileSync(path, target.content);
  return { path, turn: target.turn, restored: true, forceable: false, was: force ? undefined : held?.turn };
};

// Matching any stored state is enough: an earlier restore also leaves disk off head, and
// refusing that would make every restore after the first need force.
const heldTurn = ({ key, index, path }: Omit<At, "turn">): { turn: number } | undefined => {
  const entry = index.files[path];
  const first = entry?.versions[0];
  if (!entry || !first) return undefined;
  const file = storePath(path);
  try {
    const disk = git(key, ["hash-object", "--", path]).trim();
    const kept = entry.versions.filter((one) => !one.deleted);
    const blobs = kept.length ? lines(git(key, ["rev-parse", ...kept.map((one) => `${one.sha}:${file}`)])) : [];
    const at = blobs.findLastIndex((one) => one.trim() === disk);
    if (at >= 0) return { turn: kept[at]!.turn };
    const base = execFileSync("git", ["rev-parse", "--verify", "-q", `${baseOf({ key, index, path })}:${file}`], {
      cwd: treeDir(key),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
    return base === disk ? { turn: first.turn - 1 } : undefined;
  } catch {
    return undefined;
  }
};

const arg = (name: string): string | undefined => {
  const at = process.argv.indexOf(`--${name}`);
  return at > 0 ? process.argv[at + 1] : undefined;
};

const target = (): DiffTarget => {
  const raw = arg("to") || "head";
  if (raw === "head" || raw === "next") return raw;
  return Number(raw) || 0;
};

const need = (name: string): string => {
  const value = arg(name);
  if (!value) throw new Error(`--${name} is required`);
  return value;
};

const main = (): void => {
  const [command, key] = process.argv.slice(2);
  const keep = Number(arg("keep"));
  if (command === "prune") return out(prune(Number.isFinite(keep) ? keep : 20));
  if (!command || !key || key.startsWith("--"))
    throw new Error(
      "usage: versions <build|list|show|diff|pair|restore|receipts|prune> <key> [--path P] [--turn N] [--from N] [--to N|head|next] [--keep N]",
    );
  if (command === "receipts") return out(receiptsOf({ key }));
  const index = withLock(key, () => build(key));
  if (command === "build" || command === "list") return out(versionsOf(index, arg("path")));
  if (command === "show") return out(show({ key, index, path: need("path"), turn: Number(need("turn")) }));
  if (command === "diff")
    return out(diff({ key, index, path: need("path"), from: Number(need("from")), to: target() }));
  if (command === "pair")
    return out(pair({ key, index, path: need("path"), from: Number(need("from")), to: target() }));
  if (command === "restore")
    return out(
      withLock(key, () =>
        restore({
          key,
          index,
          path: need("path"),
          turn: Number(need("turn")),
          force: process.argv.includes("--force"),
        }),
      ),
    );
  throw new Error(`unknown command ${command}`);
};

const out = (value: unknown): void => {
  process.stdout.write(JSON.stringify(value));
};

try {
  main();
} catch (error) {
  process.stderr.write(errorText(error));
  process.exitCode = 1;
}
