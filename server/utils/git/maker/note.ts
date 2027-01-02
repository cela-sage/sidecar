import z from "zod";
import { Documents } from "../../../db/documents.ts";

export interface Commit {
  authoredAt: number;
  sha: string;
  subject: string;
}

const Note = z.object({ at: z.number(), conversation: z.string(), isGuess: z.boolean().default(false) });

export type MakerNote = z.infer<typeof Note>;

const KIND = "maker";

/** When a commit was written and its title, which a rebase and a cherry-pick both keep. */
const markOf = ({ authoredAt, subject }: Pick<Commit, "authoredAt" | "subject">): string => `${authoredAt} ${subject}`;

const of = (mark: string): MakerNote | undefined => Documents.get({ kind: KIND, key: mark, schema: Note });

const keep = (mark: string, note: MakerNote): void => {
  const had = of(mark);
  if (!had || (had.isGuess && !note.isGuess)) Documents.put({ kind: KIND, key: mark, value: note });
};

export const MakerNotes = { keep, markOf, of };
