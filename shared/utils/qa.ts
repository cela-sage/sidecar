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

export const QaTitles = { AGENT, TEAM, titleOf };
