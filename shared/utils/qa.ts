import { Titles } from "./titles.ts";

const TEAM = "QA";
const AGENT = "qa";

// A QA agent started before seats was titled `IC <qa-team> <ticket> QA`, which the one backfill of seats reads.
const slugOf = (name: string): string | undefined => {
  const title = Titles.parse(name);
  if (title?.role !== "IC") return undefined;
  const [team, slug, mark, ...rest] = title.words.slice(title.words.indexOf("IC") + 1);
  const isQa = !!team?.startsWith(AGENT) && !!slug && mark === TEAM && !rest.length;
  return isQa ? slug : undefined;
};

export const QaTitles = { AGENT, TEAM, slugOf };
