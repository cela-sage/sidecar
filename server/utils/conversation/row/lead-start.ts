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
  covers?: string;
}

export interface LeadStart {
  ask?: string;
}

const WAITS = "The project was set up just now, so read your rules and wait for the first ask.";
const LANDED = /^The ask below landed on the domain #\S+ of [^\n]+, which you lead:\n\n/;
const WELCOMED = new RegExp(`^You lead [^\\n]+ in [^\\n]+${escapeRegExp(WAITS)}$`);

const landed = ({ slug, project, ask }: Landed): string =>
  `The ask below landed on the domain #${slug} of ${project}, which you lead:\n\n${ask}`;

const welcomed = ({ slug, title, project, covers }: Welcomed): string =>
  landed({ slug, project, ask: `You lead ${title} in ${project}${covers ? `, which is ${covers}` : ""}. ${WAITS}` });

const parse = (text: string): LeadStart | undefined => {
  const [head] = LANDED.exec(text) ?? [];
  if (!head) return undefined;
  const ask = text.slice(head.length);
  return filled({ ask: WELCOMED.test(ask) ? undefined : ask });
};

export const LeadStarts = { landed, parse, welcomed };
