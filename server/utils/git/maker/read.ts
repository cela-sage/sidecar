import { countBy, maxBy } from "es-toolkit";
import z from "zod";
import { Documents } from "../../../db/documents.ts";
import { Grown, type GrownFile, type PlaceOfFile } from "../../conversation/row/grown.ts";
import { ReadOn } from "../../conversation/row/read-on.ts";
import { CommitCalls, type CommitCall } from "./call.ts";
import { MadeCommits, type Made } from "./made.ts";
import { MakerNotes, type Commit } from "./note.ts";
import { Patches } from "./patch.ts";

export interface MakerReadOptions {
  isWanted?: () => boolean;
}

interface Noting extends Made {
  at: number;
  conversation: string;
}

const KIND = "maker-read";
const MOST_AT_ONCE_BYTES = 4 * 1024 * 1024;

const Place = z.object({ offset: z.number(), seam: z.string().optional() });

const unread = (): Promise<GrownFile[]> => {
  const places = new Map(Documents.all(KIND, Place).map(({ key, value }) => [key, value]));
  return Grown.all((file) => places.get(file));
};

const ownerOf = (commits: Commit[]): string | undefined => {
  const owners = commits.flatMap((commit) => MakerNotes.of(MakerNotes.markOf(commit))?.conversation ?? []);
  return maxBy(Object.entries(countBy(owners, (owner) => owner)), ([, count]) => count)?.[0];
};

const noteBranch = async ({ at, dir, tip }: Omit<Noting, "conversation">): Promise<void> => {
  for (const { commits, patch } of tip ? await Patches.ofBranch(dir, tip) : []) {
    const conversation = patch && ownerOf(commits);
    if (conversation) MakerNotes.keep(patch, { at, conversation, isGuess: false });
  }
};

const note = async (noting: Noting): Promise<void> => {
  const { at, commits, conversation } = noting;
  for (const commit of commits)
    MakerNotes.keep(MakerNotes.markOf(commit), { at, conversation, isGuess: commit.isGuess });
  await noteBranch(noting);
};

const read = async (files: GrownFile[], { isWanted = () => true }: MakerReadOptions = {}): Promise<void> => {
  const madeBy = MadeCommits.reader();
  const noteCall = async (call: CommitCall, conversation: string): Promise<void> => {
    for (const made of await madeBy(call)) await note({ ...made, at: call.from, conversation });
  };
  for (const { conversation, file, offset, path } of files) {
    if (!isWanted()) return;
    const { calls, end } = await CommitCalls.read(path, offset);
    for (const call of calls) await noteCall(call, conversation);
    Documents.put({ kind: KIND, key: file, value: ReadOn.placeAt(path, end) });
  }
};

/** Reads on in a few conversations before their commits are shown, and leaves a long stretch to the sweep. */
const catchUp = async (keys: string[]): Promise<void> => {
  const placeOf: PlaceOfFile = (file) => Documents.get({ kind: KIND, key: file, schema: Place });
  const files = await Grown.among(keys, placeOf);
  await read(files.filter(({ offset, size }) => size - offset < MOST_AT_ONCE_BYTES));
};

export const MakerReads = { catchUp, read, unread };
