import { Git } from "../../../../lib/git.ts";
import { Brought } from "../../git/change/brought.ts";
import { Books } from "./book.ts";

export interface HeadMove {
  isMoved: boolean;
  brought: Set<string>;
  isElsewhere?: boolean;
}

const STILL: HeadMove = { isMoved: false, brought: new Set() };

const of = async (session: string, root: string): Promise<HeadMove> => {
  const from = Books.of(session).heads[root];
  const to = await Git.shaOf(root);
  if (!from || !to || from === to) return STILL;
  const [brought, isOnward] = await Promise.all([
    Brought.between({ root, from, to }).catch(() => new Set<string>()),
    Git.isAncestor(root, { commit: from, of: to }),
  ]);
  return { isMoved: true, brought, isElsewhere: !isOnward };
};

export const HeadMoves = { STILL, of };
