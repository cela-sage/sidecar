import { When } from "../when.ts";

export interface StillTold {
  isEmpty: boolean;
  slug: string;
  stillMs: number;
  user: string;
}

const OPENER = "The card of the ticket";

const textOf = ({ isEmpty, slug, stillMs, user }: StillTold): string =>
  [
    `${OPENER} ${slug} ${isEmpty ? "holds no tasks yet" : `has not changed for ${When.span(stillMs)}`}, and ${user} reads there what you do.`,
    "Bring it up to date with `tasks` of your `task` tool: what is done, what is on now and what is next.",
    "A question on it that no longer holds you change or `withdraw`. Then go on, and tell nobody about this note.",
  ].join(" ");

const isTold = (words: string): boolean => words.startsWith(OPENER);

export const StillCard = { isTold, textOf };
