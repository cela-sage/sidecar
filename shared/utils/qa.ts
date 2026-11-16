import { Titles } from "./titles.ts";

export interface QaTitleOf {
  token: string;
  team: string;
  slug: string;
}

const TEAM = "QA";
const AGENT = "qa";

const titleOf = ({ token, team, slug }: QaTitleOf): string =>
  Titles.asLead({ token, slug: team, was: `${slug} ${TEAM}` });

// A QA agent is the one title shaped `IC <qa-team> <ticket> QA`, which is how both the server and the board find it.
const slugOf = (name: string): string | undefined => {
  const title = Titles.parse(name);
  if (title?.role !== "IC") return undefined;
  const [team, slug, mark, ...rest] = title.words.slice(title.words.indexOf("IC") + 1);
  const isQa = !!team?.startsWith(AGENT) && !!slug && mark === TEAM && !rest.length;
  return isQa ? slug : undefined;
};

export const QaTitles = { AGENT, TEAM, slugOf, titleOf };
