export interface TicketSourceParts {
  head: string;
  body: string;
  tail: string;
}

const STAMP = /^[\s\S]*?<!--\s*artifact\b[\s\S]*?-->\n?/;
const SEED = /<!-- rv:seed\n[\s\S]*?\n-->\s*$/;

const split = (source: string): TicketSourceParts => {
  const head = STAMP.exec(source)?.[0] ?? "";
  const rest = source.slice(head.length);
  const tail = SEED.exec(rest)?.[0] ?? "";
  return { head, body: rest.slice(0, rest.length - tail.length), tail };
};

const join = ({ head, body, tail }: TicketSourceParts): string =>
  `${head}${body.replace(/\s*$/, "\n")}${tail ? `\n${tail}` : ""}`;

const withBody = (source: string, body: string): string => join({ ...split(source), body });

export const TicketSource = { join, split, withBody };
