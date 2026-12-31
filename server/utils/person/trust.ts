import z from "zod";
import { SidecarConfig } from "../../../lib/config.ts";
import { Documents } from "../../db/documents.ts";
import { People } from "./people.ts";

export interface TrustAnswer {
  key: string;
  about: string;
  isPick: boolean;
}

export interface TrustHeard {
  keep: () => void;
  told?: string;
}

const KIND = "trust";
const FIRST = 5;
const AGAIN = 10;

const Counted = z.record(z.string(), z.object({ inRow: z.number(), needs: z.number() }));

const ALONE = `What a \`trust\` line names, they let you decide alone:
- Do it without asking, on a ticket too. Once it is in, text it in a line, with a picture where it shows and a \`::button\` “Put it back” whose \`tell\` says what goes back.
- When they put one back, in words too, do that, \`forget\` the line and ask again from then on.
- What costs money, reaches other people or can't be undone still goes to them.`;

const wordsOf = (about: string): string => about.toLowerCase();

const offerOf = (about: string, inRow: number): string =>
  `That is ${inRow} answers in a row about “${about}” where ${SidecarConfig.user()} took your pick. Offer once, right after you did this one, to decide these alone: say in a line how often they took it and that they see each one after and can put it back, then \`ask\` “Want me to just do ${about}?” with “Yes, just do them” and “Keep asking”, without \`about\`. On a yes, keep “${about}” with \`remember\` as \`trust\`. Offer nothing where these cost money, reach other people or can't be undone.`;

/** How often in a row the user took a lead's own pick on one kind of question, kept once its lead has heard the answer. */
const heard = ({ about, isPick, key }: TrustAnswer): TrustHeard | undefined => {
  People.mint(key);
  const person = People.of(key);
  if (!person) return undefined;
  const kind = wordsOf(about);
  if (person.memory.some(({ as, text }) => as === "trust" && wordsOf(text) === kind)) return undefined;
  const all = Documents.get({ kind: KIND, key: person.id, schema: Counted }) ?? {};
  const was = all[kind] ?? { inRow: 0, needs: FIRST };
  const inRow = isPick ? was.inRow + 1 : 0;
  const isDue = inRow >= was.needs;
  const next = isDue ? { inRow: 0, needs: AGAIN } : { ...was, inRow };
  return {
    keep: () => Documents.put({ kind: KIND, key: person.id, value: { ...all, [kind]: next } }),
    ...(isDue ? { told: offerOf(about, inRow) } : {}),
  };
};

export const Trust = { ALONE, heard };
