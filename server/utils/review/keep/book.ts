import z from "zod";
import { legacyReviewHome, MAX_BYTES, reviewHome } from "../ledger.ts";
import { ReviewDiff, type PatchHunk, type Text } from "./diff.ts";

const Tracked = z.object({ turns: z.array(z.number()), blob: z.string().optional() });
const Step = z.object({
  label: z.string(),
  paths: z.array(z.string()),
  before: z.record(z.string(), Tracked),
  after: z.record(z.string(), Tracked),
  disk: z.array(z.object({ path: z.string(), before: z.string().optional(), after: z.string().optional() })),
});
const Saved = z.object({
  turn: z.number().catch(0),
  files: z.record(z.string(), Tracked).catch({}),
  undo: z.array(Step).catch([]),
  redo: z.array(Step).catch([]),
});

type Tracked = z.infer<typeof Tracked>;
type Step = z.infer<typeof Step>;

export interface Book {
  dir: string;
  turn: number;
  revision: number;
  files: Record<string, Tracked>;
  undo: Step[];
  redo: Step[];
}

export interface Port {
  book: { get: () => Book; update: (change: (book: Book) => Book) => void };
  read: (path: string) => Promise<string>;
  write: (path: string, text: string) => Promise<void>;
  exists: (path: string) => Promise<boolean>;
  remove: (path: string) => Promise<void>;
  tell: (text: string) => void;
  toast: (text: string) => void;
}

interface Content {
  text: string;
}

type Shown = (path: string) => string;

export interface RejectOptions {
  paths: readonly string[];
  shown: Shown;
}

export interface LinesOptions {
  path: string;
  old: readonly number[];
  new: readonly number[];
  isAccept: boolean;
  shown: string;
}

export interface RecordOptions {
  port: Port;
  label: string;
  paths: readonly string[];
  decide: () => Promise<void>;
}

export interface TravelOptions {
  way: "undo" | "redo";
  shown: Shown;
}

// Line indices are 0-based here; the sidecar's 1-based numbers are converted at the edge.
interface Pair {
  original: Text;
  current: Text;
}

interface Snapshot {
  files: Record<string, Tracked>;
  disk: Map<string, string>;
}

export const EMPTY_BOOK: Book = { dir: "", turn: 0, revision: 0, files: {}, undo: [], redo: [] };

const HISTORY = 50;

let saving: Promise<void> = Promise.resolve();

const contentOf = async (port: Port, path: string): Promise<Content | undefined> =>
  (await port.exists(path)) ? { text: await port.read(path) } : undefined;

const isSame = (a?: Content, b?: Content): boolean => (!a || !b ? !a && !b : a.text === b.text);

const blobPath = (dir: string, blob: string): string => `${dir}/blobs/${blob}`;

const hashOf = async (text: string): Promise<string> => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
};

const isReviewable = (content?: Content): boolean =>
  !content || (content.text.length < MAX_BYTES && !content.text.includes("\u0000"));

export interface BookOriginalOptions {
  port: Port;
  dir: string;
  tracked: Tracked;
}

const originalOf = async ({ port, dir, tracked }: BookOriginalOptions): Promise<Content | undefined> =>
  tracked.blob ? { text: await port.read(blobPath(dir, tracked.blob)) } : undefined;

const without = (files: Book["files"], paths: readonly string[]): Book["files"] =>
  Object.fromEntries(Object.entries(files).filter(([path]) => !paths.includes(path)));

const only = (files: Book["files"], paths: readonly string[]): Book["files"] =>
  Object.fromEntries(Object.entries(files).filter(([path]) => paths.includes(path)));

const writeAfter = async (port: Port, previous: Promise<void>): Promise<void> => {
  await previous;
  const { dir, turn, files, undo, redo } = port.book.get();
  if (!dir) return;
  await port.write(`${dir}/review.json`, JSON.stringify({ turn, files, undo, redo }));
};

const save = (port: Port): Promise<void> => {
  saving = writeAfter(port, saving).catch(() => undefined);
  return saving;
};

const mutate = async (port: Port, change: (book: Book) => Book): Promise<void> => {
  port.book.update((current) => ({ ...change(current), revision: current.revision + 1 }));
  await save(port);
};

const store = async (port: Port, text: string): Promise<string> => {
  const { dir } = port.book.get();
  const blob = await hashOf(text);
  if (!(await port.exists(blobPath(dir, blob)))) await port.write(blobPath(dir, blob), text);
  return blob;
};

export interface BookRememberOptions {
  port: Port;
  path: string;
  original?: Content;
}

const remember = async ({ port, path, original }: BookRememberOptions): Promise<void> => {
  if (!isReviewable(original)) return;
  const blob = original && (await store(port, original.text));
  await mutate(port, (current) =>
    current.files[path]
      ? current
      : { ...current, files: { ...current.files, [path]: blob ? { turns: [], blob } : { turns: [] } } },
  );
};

const isSettled = async (port: Port, path: string): Promise<boolean> => {
  const { dir, files } = port.book.get();
  const tracked = files[path];
  return !tracked || isSame(await originalOf({ port, dir, tracked }), await contentOf(port, path));
};

const snapshotOf = async (port: Port, paths: readonly string[]): Promise<Snapshot> => {
  const disk = new Map<string, string>();
  for (const path of paths) {
    const content = await contentOf(port, path);
    if (content && isReviewable(content)) disk.set(path, await store(port, content.text));
  }
  return { files: only(port.book.get().files, paths), disk };
};

const blobText = async (port: Port, blob = ""): Promise<Content | undefined> =>
  blob ? { text: await port.read(blobPath(port.book.get().dir, blob)) } : undefined;

const spanOf = (numbers: readonly number[]): string => {
  const sorted = [...numbers].sort((a, b) => a - b).map((n) => n + 1);
  const isRun = sorted.every((n, i) => i === 0 || n === (sorted[i - 1] ?? 0) + 1);
  if (sorted.length === 1) return `line ${sorted[0]}`;
  return isRun ? `lines ${sorted[0]}-${sorted.at(-1)}` : `lines ${sorted.join(", ")}`;
};

// A review begun in turn-diff's folder carries on there, so its history is not split across two.
const open = async (port: Port, id: string): Promise<void> => {
  const legacy = `${legacyReviewHome()}/${id}`;
  const fresh = `${reviewHome()}/${id}`;
  const isFresh = await contentOf(port, `${fresh}/review.json`);
  const isLegacy = await contentOf(port, `${legacy}/review.json`);
  const dir = !isFresh && isLegacy ? legacy : fresh;
  const saved = await contentOf(port, `${dir}/review.json`);
  const parsed = Saved.safeParse(saved ? JSON.parse(saved.text) : {});
  const { turn, files, undo, redo } = parsed.success ? parsed.data : Saved.parse({});
  port.book.update((current) => ({ dir, turn, revision: current.revision + 1, files, undo, redo }));
};

// A /clear carries on under a new session id with no session.start, so the book reopens for whichever id is live.
const follow = async (port: Port, id: string): Promise<void> => {
  if (!port.book.get().dir.endsWith(`/${id}`)) await open(port, id);
};

const beginTurn = (port: Port): Promise<void> => mutate(port, (current) => ({ ...current, turn: current.turn + 1 }));

const baseline = async (port: Port, path: string): Promise<void> => {
  if (port.book.get().files[path]) return;
  await remember({ port, path, original: await contentOf(port, path) });
};

export interface BookBaselineFromPatchOptions {
  port: Port;
  path: string;
  hunks: readonly PatchHunk[];
}

// A Bash command reports its hunks after it ran, so the left side is rebuilt from them.
const baselineFromPatch = async ({ port, path, hunks }: BookBaselineFromPatchOptions): Promise<void> => {
  if (port.book.get().files[path]) return;
  const isCreated = hunks.every((hunk) => hunk.lines.every((line) => line.startsWith("+") || line.startsWith("\\")));
  if (isCreated) return remember({ port, path });
  const after = await contentOf(port, path);
  const original = ReviewDiff.unapply(ReviewDiff.textOf(after?.text), hunks);
  if (original) await remember({ port, path, original: { text: ReviewDiff.sourceOf(original) } });
};

const touched = async (port: Port, path: string): Promise<void> => {
  const { turn, files } = port.book.get();
  const tracked = files[path];
  if (!tracked) return;
  if (await isSettled(port, path))
    return mutate(port, (current) => ({ ...current, files: without(current.files, [path]) }));
  if (tracked.turns.includes(turn)) return mutate(port, (current) => current);
  await mutate(port, (current) => {
    const now = current.files[path];
    if (!now || now.turns.includes(turn)) return current;
    return { ...current, files: { ...current.files, [path]: { ...now, turns: [...now.turns, turn] } } };
  });
};

const recheck = async (port: Port): Promise<void> => {
  for (const path of Object.keys(port.book.get().files)) await touched(port, path);
};

const pair = async (port: Port, path: string): Promise<Pair | undefined> => {
  const { dir, files } = port.book.get();
  const tracked = files[path];
  if (!tracked) return undefined;
  const [original, current] = await Promise.all([originalOf({ port, dir, tracked }), contentOf(port, path)]);
  return { original: ReviewDiff.textOf(original?.text), current: ReviewDiff.textOf(current?.text) };
};

const approve = (port: Port, paths: readonly string[]): Promise<void> =>
  mutate(port, (current) => ({ ...current, files: without(current.files, paths) }));

const reject = async (port: Port, { paths, shown }: RejectOptions): Promise<void> => {
  const { dir, files } = port.book.get();
  const now = Date.now();
  const undone: string[] = [];
  for (const path of paths) {
    const tracked = files[path];
    if (!tracked) continue;
    const current = await contentOf(port, path);
    if (current) await port.write(`${dir}/rejected/${now}${path}`, current.text);
    const original = await originalOf({ port, dir, tracked });
    if (original) await port.write(path, original.text);
    else await port.remove(path);
    undone.push(`${shown(path)}${original ? "" : " (new, so deleted)"}`);
  }
  await mutate(port, (current) => ({ ...current, files: without(current.files, paths) }));
  if (undone.length > 0)
    port.tell(
      `The user rejected your changes in the sidecar review, so these files are back to how they were before you touched them: ${undone.join(", ")}. Re-read a file before editing it again.`,
    );
};

// Accepting moves the original forward and leaves the disk alone; rejecting rewrites the file and tells Claude.
const lines = async (port: Port, { path, old, new: picked, isAccept, shown }: LinesOptions): Promise<void> => {
  const both = await pair(port, path);
  if (!both || (old.length === 0 && picked.length === 0)) return;
  const merged = ReviewDiff.sourceOf(ReviewDiff.pick({ ...both, old, new: picked, isAccept }));
  if (isAccept) {
    const blob = await store(port, merged);
    await mutate(port, (current) => {
      const now = current.files[path];
      return now ? { ...current, files: { ...current.files, [path]: { ...now, blob } } } : current;
    });
  } else {
    const { dir } = port.book.get();
    const before = await contentOf(port, path);
    if (before) await port.write(`${dir}/rejected/${Date.now()}${path}`, before.text);
    await port.write(path, merged);
  }
  if (await isSettled(port, path))
    await mutate(port, (current) => ({ ...current, files: without(current.files, [path]) }));
  if (isAccept) return;
  const which = picked.length > 0 ? spanOf(picked) : `the removed original ${spanOf(old)}`;
  port.tell(
    `The user rejected ${which} of ${shown} in the sidecar review, and the file has the original there again. Re-read it before editing it again.`,
  );
};

// Both sides of what a decision touched are kept, so the sidecar can put either one back.
const record = async ({ port, label, paths, decide }: RecordOptions): Promise<void> => {
  const before = await snapshotOf(port, paths);
  await decide();
  const after = await snapshotOf(port, paths);
  const disk = paths.flatMap((path) => {
    const [was, is] = [before.disk.get(path), after.disk.get(path)];
    return was === is ? [] : [{ path, ...(was && { before: was }), ...(is && { after: is }) }];
  });
  if (!disk.length && JSON.stringify(before.files) === JSON.stringify(after.files)) return;
  const step: Step = { label, paths: [...paths], before: before.files, after: after.files, disk };
  await mutate(port, (current) => ({ ...current, undo: [...current.undo, step].slice(-HISTORY), redo: [] }));
};

// A file edited since the decision would lose that edit, so the step waits until the disk matches it again.
const travel = async (port: Port, { way, shown }: TravelOptions): Promise<void> => {
  const step = port.book.get()[way].at(-1);
  if (!step) return;
  const [from, to] = way === "undo" ? (["after", "before"] as const) : (["before", "after"] as const);
  for (const sides of step.disk) {
    if (!isSame(await contentOf(port, sides.path), await blobText(port, sides[from]))) {
      port.toast(`${shown(sides.path)} changed after ${step.label}, so the sidecar cannot ${way} it`);
      return;
    }
  }
  for (const sides of step.disk) {
    const content = await blobText(port, sides[to]);
    if (content) await port.write(sides.path, content.text);
    else await port.remove(sides.path);
  }
  await mutate(port, (current) => ({
    ...current,
    files: { ...without(current.files, step.paths), ...step[to] },
    undo: way === "undo" ? current.undo.slice(0, -1) : [...current.undo, step],
    redo: way === "undo" ? [...current.redo, step] : current.redo.slice(0, -1),
  }));
  if (!step.disk.length) return;
  port.tell(
    `The user ${way === "undo" ? "undid" : "redid"} ${step.label} in the sidecar review, which rewrote ${step.disk.map((sides) => shown(sides.path)).join(", ")} on disk. Re-read a file before editing it again.`,
  );
};

export const ReviewBook = {
  approve,
  baseline,
  baselineFromPatch,
  beginTurn,
  follow,
  lines,
  recheck,
  record,
  reject,
  spanOf,
  touched,
  travel,
};
