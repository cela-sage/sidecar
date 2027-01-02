import { uniqBy } from "es-toolkit";
import { isInside } from "../../../../lib/file.ts";
import type { GitCrew, GitMaker, GitPerson } from "../../../../shared/types/git/person.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Faces } from "../../conversation/list/avatar.ts";
import { Moves } from "../../conversation/list/move.ts";
import { Seating } from "../../team/seating.ts";
import { Status } from "../change/status.ts";
import { MakerNotes, type Commit, type MakerNote } from "./note.ts";
import { MakerReads } from "./read.ts";
import { Patches } from "./patch.ts";

export interface MakersOptions<Shown extends Commit> extends NotesAsked {
  commits: Shown[];
  crew: GitCrew;
}

type Made<Shown> = Shown & { maker?: GitMaker };

interface NotesAsked {
  commits: Commit[];
  root: string;
}

const UNCOMMITTED = /^0+$/;

const notesOf = async ({ commits, root }: NotesAsked): Promise<Map<string, MakerNote>> => {
  const notes = new Map<string, MakerNote>();
  for (const commit of commits) {
    const note = MakerNotes.of(MakerNotes.markOf(commit));
    if (note) notes.set(commit.sha, note);
  }
  const unknown = commits.flatMap(({ sha }) => (notes.has(sha) || UNCOMMITTED.test(sha) ? [] : sha));
  for (const [sha, patch] of await Patches.ofCommits(root, unknown)) {
    const note = patch && MakerNotes.of(patch);
    if (note) notes.set(sha, note);
  }
  return notes;
};

const known = async (asked: NotesAsked): Promise<Map<string, GitMaker>> => {
  const notes = await notesOf(asked);
  const latest = Moves.follow();
  const faces = Faces.all();
  const seats = Seating.all();
  const makers = new Map<string, GitMaker>();
  for (const [sha, { at, conversation }] of notes) {
    const key = latest(conversation);
    const face = faces.get(key);
    if (face) makers.set(sha, { at, face, key, ...filled({ role: seats.get(key)?.role }) });
  }
  return makers;
};

const isHere = ({ cwd }: GitPerson, trees: string[]): boolean => trees.some((tree) => isInside(tree, cwd));

/** Each commit with the agent that made it, also once it was rebased or squashed. One that nobody is known for stays as it is. */
const attach = async <Shown extends Commit>({ commits, crew, root }: MakersOptions<Shown>): Promise<Made<Shown>[]> => {
  const trees = (await Status.treesOf(root)).map(({ path }) => path);
  await MakerReads.catchUp(crew.people.filter((one) => isHere(one, trees)).map(({ key }) => key));
  const makers = await known({ commits: uniqBy(commits, ({ sha }) => sha), root });
  return commits.map((one) => ({ ...one, ...filled({ maker: makers.get(one.sha) }) }));
};

export const Makers = { attach };
