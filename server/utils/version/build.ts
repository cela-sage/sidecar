import { existsSync } from "node:fs";
import { basename, dirname } from "node:path";
import { Git } from "../../../lib/git.ts";
import type { BaselineOrigin } from "../../../shared/types/version.ts";
import { shortSha } from "../../../shared/utils/text.ts";
import { identityOf, transcriptOf } from "../conversation/list/transcripts.ts";
import type { FileTouch } from "../conversation/receipts/call.ts";
import { Receipts, type ParsedTurn } from "../conversation/receipts/turns.ts";
import { advance, planOf, type FileState, type StorePlan, type TurnPlan } from "./plan.ts";
import { VersionStore, type IndexedFile, type StoreCommit, type StoreIndex } from "./store.ts";

interface Tracked {
  path: string;
  content: string;
  sha: string;
}

interface Mark {
  by: string;
  deleted?: true;
}

type Marks = Map<string, Map<number, Mark>>;

interface Rebuilt {
  marks: Marks;
  tracked: Map<number, Tracked[]>;
}

interface Row {
  added: number;
  removed: number;
  file: string;
}

interface Commit {
  sha: string;
  parent: string;
  turn: number;
  rows: Row[];
}

interface Mirroring {
  key: string;
  who: string;
  reopened: number;
}

interface Hydrating {
  key: string;
  who: string;
  plan: StorePlan;
  marks: Marks;
}

// The transcript never sees a shell write, so a tracked file's own history is the honest starting point.
const trackedAt = (path: string, at: number): Tracked | undefined => {
  const dir = dirname(path);
  const root = Git.askSync(dir, "rev-parse", "--show-toplevel");
  if (!root) return undefined;
  const sha = Git.askSync(root, "rev-list", "-1", `--before=${new Date(at).toISOString()}`, "HEAD");
  const blob = `${sha}:${Git.askSync(dir, "rev-parse", "--show-prefix")}${basename(path)}`;
  if (!sha || !Git.holdsSync(root, "cat-file", "-e", blob)) return undefined;
  return { path, content: Git.readSync(root, "show", blob), sha };
};

const replay = (from: string, touches: FileTouch[]): string | undefined => {
  let content: string | undefined = from;
  for (const touch of touches) {
    if (touch.kind === "delete") return undefined;
    content = advance(content, touch);
  }
  return content;
};

// A baseline found in git only fills in the turn that found it, so a later turn replays the whole chain from there.
const rebuild = ({ plan, turns, who }: { plan: StorePlan; turns: ParsedTurn[]; who: string }): Rebuilt => {
  const marks: Marks = new Map();
  const tracked = new Map<number, Tracked[]>();
  const starts = new Map<string, string>();

  const track = (path: string, { turn, at }: TurnPlan): void => {
    const found = plan.baselines.get(path) === "unknown" ? trackedAt(path, at) : undefined;
    if (!found) return;
    plan.baselines.set(path, "reconstructed");
    starts.set(path, found.content);
    tracked.set(turn, [...(tracked.get(turn) ?? []), found]);
  };

  const touchesUpTo = (turn: number, path: string): FileTouch[] =>
    turns
      .filter((one) => one.receipt.turn <= turn)
      .flatMap((one) => one.touches)
      .filter((touch) => touch.path === path);

  for (const turn of plan.plans) {
    for (const file of turn.files) {
      track(file.path, turn);
      const start = starts.get(file.path);
      if (typeof file.content !== "string" && typeof start === "string") {
        file.content = replay(start, touchesUpTo(turn.turn, file.path));
      }
      const mark: Mark = { by: file.by || who, deleted: typeof file.content === "string" ? undefined : true };
      marks.set(file.path, (marks.get(file.path) ?? new Map<number, Mark>()).set(turn.turn, mark));
    }
  }
  return { marks, tracked };
};

// A reopened turn's earlier files already sit in the store, and baselining them again would undo them.
const mirror = (
  { turn, at, by, baselines, files }: TurnPlan,
  { key, tracked, who, reopened }: Mirroring & { tracked: Tracked[] },
): void => {
  const isNew = ({ path }: { path: string }): boolean => turn !== reopened || !VersionStore.holds(key, path);
  const save = (states: Omit<FileState, "by">[], commit: Pick<StoreCommit, "by" | "message">): void => {
    if (!states.length) return;
    for (const state of states) VersionStore.put(key, state);
    VersionStore.commit(key, { ...commit, at });
  };
  const fromGit = tracked.filter(isNew);
  const message = `baseline before turn ${turn}`;
  save(baselines.filter(isNew), { by: who, message });
  save(fromGit, { by: who, message: `${message} from git ${shortSha(fromGit[0]?.sha ?? "")}` });
  save(files, { by: by || who, message: `turn ${turn}` });
};

const rowsOf = (lines: string[]): Row[] =>
  lines.flatMap((line) => {
    const [added, removed, file] = line.split("\t");
    return file ? [{ added: Number(added) || 0, removed: Number(removed) || 0, file }] : [];
  });

// One `git log --numstat` beats a diff per version. A commit that is no turn's has turn 0, and a store with no commit yet has no versions.
const commitsOf = (tree: string): Commit[] => {
  if (!Git.holdsSync(tree, "rev-parse", "--verify", "-q", "HEAD")) return [];
  const log = Git.readSync(tree, "log", "--reverse", "--numstat", "--format=%x00%H %s", "--no-renames");
  const heads = log.split("\0").slice(1);
  const shas = heads.map((one) => one.slice(0, one.indexOf(" ")));
  return heads.map((one, at) => {
    const [head = "", ...lines] = one.split("\n");
    return {
      sha: shas[at] ?? "",
      parent: shas[at - 1] ?? VersionStore.EMPTY_TREE,
      turn: Number(/^\S+ turn (\d+)$/.exec(head)?.[1] ?? 0),
      rows: rowsOf(lines),
    };
  });
};

// A rebuild mid-turn commits that turn again, which must stay one version.
const filesOf = ({ key, who, plan, marks }: Hydrating): Record<string, IndexedFile> => {
  const tree = VersionStore.treeOf(key);
  const baselineOf = (path: string): BaselineOrigin => plan.baselines.get(path) ?? "unknown";
  const at = new Map(plan.plans.map((one) => [one.turn, one.at]));
  const starts = new Map<string, string>();
  const files: Record<string, IndexedFile> = {};
  for (const path of plan.baselines.keys()) files[path] = { baseline: baselineOf(path), versions: [] };
  for (const [path, skipped] of plan.skipped) files[path] = { baseline: baselineOf(path), skipped, versions: [] };

  for (const { sha, parent, turn, rows } of commitsOf(tree)) {
    if (!turn) continue;
    for (const { added, removed, file } of rows) {
      const path = `/${file}`;
      const entry = (files[path] ??= { baseline: "unknown", versions: [] });
      const mark = marks.get(path)?.get(turn);
      const bytes = Number(Git.askSync(tree, "cat-file", "-s", `${sha}:${file}`)) || 0;
      const last = entry.versions.at(-1);
      if (last?.turn === turn) {
        const since = Git.readSync(tree, "diff", "--numstat", starts.get(path) ?? parent, sha, "--", file);
        const { added = 0, removed = 0 } = rowsOf(since.split("\n"))[0] ?? {};
        Object.assign(last, { sha, by: mark?.by || last.by, bytes, added, removed, deleted: mark?.deleted });
        continue;
      }
      const isFirst = !entry.versions.length;
      if (isFirst) entry.base = parent;
      starts.set(path, parent);
      entry.versions.push({
        path,
        turn,
        at: at.get(turn) ?? 0,
        by: mark?.by || who,
        sha,
        bytes,
        added,
        removed,
        created: (isFirst && entry.baseline === "absent") || undefined,
        deleted: mark?.deleted,
      });
    }
  }
  return files;
};

/** Brings a conversation's store up to its transcript, writing the last turn it held again, which may have been open. */
export const buildStore = (key: string): StoreIndex => {
  const ref = transcriptOf(key);
  if (!ref) return { key, id: "", size: 0, turns: 0, bytes: 0, files: {} };
  const known = existsSync(VersionStore.treeOf(key)) ? VersionStore.read(key) : undefined;
  if (known?.id === ref.id && known.size === ref.size) return known;

  const turns = Receipts.turnsOf(key);
  const plan = planOf(turns);
  const who = identityOf(ref).names[0] || key;
  const { marks, tracked } = rebuild({ plan, turns, who });
  const isKept = known?.id === ref.id && known.turns <= plan.plans.length;
  if (!isKept) VersionStore.init(key);
  const reopened = isKept ? known.turns : 0;
  for (const turn of plan.plans) {
    if (turn.turn >= reopened) mirror(turn, { key, tracked: tracked.get(turn.turn) ?? [], who, reopened });
  }

  const index: StoreIndex = {
    key,
    id: ref.id,
    size: ref.size,
    turns: plan.plans.length,
    bytes: VersionStore.bytesOf(key),
    capped: plan.capped,
    files: filesOf({ key, who, plan, marks }),
  };
  VersionStore.write(index);
  return index;
};
