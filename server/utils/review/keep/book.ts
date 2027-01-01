import { createHash } from "node:crypto";
import { existsSync } from "node:fs";
import { join } from "node:path";
import z from "zod";
import { listDir, mtimeOf, readJsonRecord, readTextSafe, writeAtomic } from "../../../../lib/file.ts";
import { Sidecar } from "../../../../lib/sidecar/paths.ts";
import { ReviewPastKind } from "../../../../shared/types/review.ts";
import { keyOf } from "../../conversation/list/paths.ts";
import { reviewEdited } from "../edited.ts";
import { Contents, type Content } from "./content.ts";

const Side = z.object({ blob: z.string().optional() });

const Tracked = Side.extend({
  seen: Side.optional(),
  root: z.string().optional(),
  mixedWith: z.array(z.string()).optional(),
});

const Files = z.record(z.string(), Tracked);
const Left = z.object({ was: Side, now: Side, at: z.number(), root: z.string().optional() });
const Rewritten = z.object({ path: z.string(), was: Side, now: Side });

const Step = z.object({
  kind: ReviewPastKind,
  what: z.string(),
  turn: z.number(),
  paths: z.array(z.string()),
  before: Files,
  after: Files,
  disk: z.array(Rewritten),
  committed: z.array(z.string()),
});

const Saved = z.object({
  turn: z.number().catch(0),
  files: Files.catch({}),
  back: z.array(Step).catch([]),
  forward: z.array(Step).catch([]),
  tells: z.array(z.string()).catch([]),
  heads: z.record(z.string(), z.string()).catch({}),
  left: z.record(z.string(), Left).catch({}),
  last: z.object({ path: z.string(), folder: z.string().optional() }).optional().catch(undefined),
});

export type Side = z.infer<typeof Side>;
export type Tracked = z.infer<typeof Tracked>;
export type Left = z.infer<typeof Left>;
export type BookStep = z.infer<typeof Step>;
export type Book = z.infer<typeof Saved>;

const FILE = "review.json";

const books = new Map<string, Book>();
const queues = new Map<string, Promise<unknown>>();

const home = (): string => join(Sidecar.home(), "review");

const dirOf = (session: string): string => join(home(), session);

const sessionOf = (key: string): string | undefined =>
  key ? listDir(home()).find((name) => name.startsWith(key)) : undefined;

const of = (session: string): Book => {
  const held = books.get(session);
  if (held) return held;
  const read = Saved.parse(readJsonRecord(join(dirOf(session), FILE)) ?? {});
  books.set(session, read);
  return read;
};

const change = (session: string, next: Partial<Book>): void => {
  const book = { ...of(session), ...next };
  books.set(session, book);
  writeAtomic({ path: join(dirOf(session), FILE), text: JSON.stringify(book) });
  reviewEdited.emit(keyOf(session));
};

export interface BookPut {
  session: string;
  path: string;
  tracked?: Tracked;
}

const put = ({ session, path, tracked }: BookPut): void => {
  const { [path]: _, ...rest } = of(session).files;
  change(session, { files: tracked ? { ...rest, [path]: tracked } : rest });
};

const blobAt = (session: string, blob: string): string => join(dirOf(session), "blobs", blob);

const sideOf = (session: string, content: Content): Side => {
  if (Contents.isGone(content)) return {};
  const { text } = content;
  const blob = createHash("sha256").update(text).digest("hex");
  const path = blobAt(session, blob);
  if (!existsSync(path)) writeAtomic({ path, text });
  return { blob };
};

// Undefined where the kept text is lost, since an empty one would empty the file on Undo.
const contentOf = (session: string, { blob }: Side): Content | undefined => {
  if (!blob) return Contents.GONE;
  const text = readTextSafe(blobAt(session, blob));
  return typeof text === "string" ? { text } : undefined;
};

const keptAt = (session: string, content: Content): { blob: string; file: string } | undefined => {
  const { blob } = sideOf(session, content);
  return blob ? { blob, file: blobAt(session, blob) } : undefined;
};

const holding = (path: string): string[] =>
  [...books].filter(([, { files }]) => !!files[path]).map(([session]) => session);

export interface BookLater {
  session: string;
  path: string;
  at: number;
}

// A book nobody asked for since the server started is still on disk, and its time says whether it is worth reading.
const isLaterElsewhere = ({ session, path, at }: BookLater): boolean =>
  listDir(home()).some(
    (other) =>
      other !== session && (mtimeOf(join(dirOf(other), FILE)) ?? 0) > at && (of(other).left[path]?.at ?? 0) > at,
  );

const after = async <T>(previous: Promise<unknown> | undefined, work: () => Promise<T>): Promise<T> => {
  await previous;
  return work();
};

// Two edits of one session would each save a book the other has not seen, so a session's steps run one at a time.
const inTurn = <T>(session: string, work: () => Promise<T>): Promise<T> => {
  const run = after(queues.get(session), work);
  queues.set(
    session,
    run.catch(() => undefined),
  );
  return run;
};

export const Books = { change, contentOf, holding, inTurn, isLaterElsewhere, keptAt, of, put, sessionOf, sideOf };
