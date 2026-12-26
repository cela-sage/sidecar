import { filled } from "../../../shared/utils/filled.ts";
import type { Drawing } from "../../../shared/utils/look/outfit.ts";
import { Ink } from "./ink.ts";

export interface LeadBlock extends Omit<Drawing, "id"> {
  n?: number;
}

export interface LeadBody {
  eyes: number;
  /** How far from the middle each lens stands, of a monocle or of glasses. */
  lenses: number[];
  path: string;
}

const OPEN = /^<lead\b([^>]*)>/;
const CLOSE = "</lead>";
const BEST = /<best\s+n="(\d+)"/;
const MAX_CHARS = 4000;

const traitOf = (tag: string, name: string): string | undefined => new RegExp(`\\b${name}="([^"]*)"`).exec(tag)?.[1];

const wearOf = (inner: string): string =>
  Ink.parts(inner)
    .map(({ at, tag }) => {
      const traits = Object.entries(at).map(([name, value]) => `${name}="${value}"`);
      return `<${tag} ${traits.join(" ")}/>`;
    })
    .join("");

/** The head a drawing brings, how far down it the eyes sit and what stands on them. */
const bodyOf = (wear: string): LeadBody | undefined => {
  const { d, eyes } = Ink.parts(wear).find(({ at }) => at.fill === "body")?.at ?? {};
  if (!d || !eyes) return undefined;
  return { eyes: Number(eyes), lenses: Ink.head("bell", wear)?.lenses ?? [], path: d };
};

const read = (block: string): LeadBlock | undefined => {
  const head = OPEN.exec(block)?.[1] ?? "";
  const wear = wearOf(block.replace(OPEN, "").replace(CLOSE, ""));
  const object = traitOf(head, "object")
    ?.trim()
    .replace(/^(an?|the)\s+/i, "");
  const n = Number(traitOf(head, "n")) || undefined;
  if (!object || !bodyOf(wear) || wear.length > MAX_CHARS) return undefined;
  return { object, wear, ...filled({ n }) };
};

const reader = (onBlock: (block: LeadBlock) => void): ((line: string) => void) => {
  let held = "";
  return (line) => {
    held = OPEN.test(line) ? line : held && `${held}\n${line}`;
    if (!held.includes(CLOSE)) return;
    const block = read(held);
    held = "";
    if (block) onBlock(block);
  };
};

const allIn = (answer: string): LeadBlock[] => {
  const blocks: LeadBlock[] = [];
  const hear = reader((block) => blocks.push(block));
  for (const line of answer.split("\n")) hear(line.trim());
  return blocks;
};

const bestIn = (answer: string): number | undefined => Number(BEST.exec(answer)?.[1]) || undefined;

/** A drawing as Claude writes one, also where it is known by its name in Ink. */
const textOf = ({ object, wear }: Omit<LeadBlock, "n">): string =>
  `<lead object="${object}">\n${wearOf(wear).replaceAll("/><", "/>\n<")}\n${CLOSE}`;

export const LeadBlocks = { allIn, bestIn, bodyOf, reader, textOf };
