import { escapeRegExp } from "es-toolkit";
import { filled } from "../../../../shared/utils/filled.ts";

export interface Landed {
  slug: string;
  project: string;
  ask: string;
}

export interface Welcomed {
  slug: string;
  title: string;
  project: string;
  /** What the domain covers. */
  covers?: string;
}

export interface LeadStart {
  /** What the user asked in their own words, where they did. */
  ask?: string;
}

const WAITS = "The project was set up just now, so read your rules and wait for the first ask.";
const LANDED = /^The ask below landed on the domain #\S+ of [^\n]+, which you lead:\n\n/;
const WELCOMED = new RegExp(`^You lead [^\\n]+ in [^\\n]+${escapeRegExp(WAITS)}$`);

/** The first words of a Domain Lead whose domain the user asked something of. */
const landed = ({ slug, project, ask }: Landed): string =>
  `The ask below landed on the domain #${slug} of ${project}, which you lead:\n\n${ask}`;

/** The first words of a Domain Lead that starts with its project, before anyone asked it anything. */
const welcomed = ({ slug, title, project, covers }: Welcomed): string =>
  landed({ slug, project, ask: `You lead ${title} in ${project}${covers ? `, which is ${covers}` : ""}. ${WAITS}` });

/** What the user themselves said in the words a lead started on, or nothing where the words are no lead's start. */
const parse = (text: string): LeadStart | undefined => {
  const [head] = LANDED.exec(text) ?? [];
  if (!head) return undefined;
  const ask = text.slice(head.length);
  return filled({ ask: WELCOMED.test(ask) ? undefined : ask });
};

export const LeadStarts = { landed, parse, welcomed };
