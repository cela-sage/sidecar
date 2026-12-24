import { RuleChunks, type RuleChunk } from "./chunks.ts";
import { RuleTaker, type RuleLine } from "./taker.ts";

export type RuleLines = Record<string, RuleLine[]>;

interface RuleBlock extends RuleLine {
  isItem: boolean;
  raw: string;
  /** What follows it that no line can hold. */
  tail: string[];
}

interface RulePart {
  head: string;
  id: string;
  name: string;
}

export interface RuleSection extends RulePart {
  blocks: RuleBlock[];
  /** What no line can hold and stands before the first one. */
  lead: string[];
  raw: string;
}

export interface RuleText {
  names: string[];
  sections: RuleSection[];
  title: string;
}

interface Written {
  lines: RuleLine[];
  names: string[];
}

type Piece = Pick<RuleBlock, "isItem" | "raw">;

const SPLIT = /;\s+/;
const OPENING: RulePart = { head: "", id: "opening", name: "" };
const LEAVES: RulePart = { head: "**Leaves to others:**", id: "leaves", name: "Leaves to others" };
const OWNS: RulePart = { head: "**Owns:**", id: "owns", name: "Owns" };
const RULES: RulePart = { head: "## Rules", id: "rules", name: "Rules" };

const emptyOf = (part: RulePart): RuleSection => ({ ...part, blocks: [], lead: [], raw: "" });

const partOf = (name: string): RulePart | undefined =>
  [OWNS, LEAVES, RULES].find((one) => one.name.toLowerCase() === name.toLowerCase());

const lineOf = ({ taker, text }: RuleLine): RuleLine => ({ ...(taker ? { taker } : {}), text });

const isSame = (one: RuleLine, other: RuleLine): boolean => one.text === other.text && one.taker === other.taker;

const capital = (words: string): string => words.charAt(0).toUpperCase() + words.slice(1);

const cut = (chunks: RuleChunk[]): RuleChunk[][] => {
  const cuts: RuleChunk[][] = [[]];
  for (const chunk of chunks) {
    if (chunk.kind === "head") cuts.push([chunk]);
    else cuts.at(-1)?.push(chunk);
  }
  return cuts;
};

const sectionOf = (chunks: RuleChunk[], names: string[]): RuleSection => {
  const [first] = chunks;
  const head = first?.kind === "head" ? first : undefined;
  const id = partOf(head?.name ?? "")?.id ?? head?.name.toLowerCase();
  const section = emptyOf(head ? { head: head.head, id: id ?? "", name: head.name } : OPENING);
  const read = (words: string): RuleLine => (id === LEAVES.id ? RuleTaker.read(words, names) : { text: words });
  const said = head?.rest ? head.rest.split(SPLIT) : [];
  section.blocks = said.map(capital).map((words) => ({ ...read(words), isItem: true, raw: `- ${words}`, tail: [] }));
  for (const { kind, raw } of head ? chunks.slice(1) : chunks) {
    if (kind === "kept") (section.blocks.at(-1)?.tail ?? section.lead).push(raw);
    else section.blocks.push({ ...read(RuleChunks.wordsOf(raw)), isItem: kind === "item", raw, tail: [] });
  }
  return section;
};

// Owns and Leaves to others open a rule and Rules closes it, so a part the file lacks gets its place there.
const completed = ([opening = emptyOf(OPENING), ...rest]: RuleSection[]): RuleSection[] => {
  const lacks = ({ id }: RulePart): boolean => !rest.some((one) => one.id === id);
  const sections = lacks(OWNS) ? [emptyOf(OWNS), ...rest] : rest;
  const at = sections.findIndex((one) => one.id === OWNS.id) + 1;
  const drawn = lacks(LEAVES) ? sections.toSpliced(at, 0, emptyOf(LEAVES)) : sections;
  return [opening, ...drawn, ...(lacks(RULES) ? [emptyOf(RULES)] : [])];
};

/** A rule file as lines by part, where a head Sidecar does not know is a part of its own, so no words are lost. */
const read = (text: string, names: string[] = []): RuleText => {
  const chunks = RuleChunks.of(text);
  const title = chunks.find(({ kind }) => kind !== "kept");
  const isTitled = title?.kind === "head" && /^#\s/.test(title.head);
  const cuts = cut(isTitled ? chunks.filter((one) => one !== title) : chunks);
  const lines = text.split("\n");
  const sections = cuts.map((one, at): RuleSection => {
    const section = sectionOf(one, names);
    const raw = lines
      .slice(one[0]?.at ?? 0, cuts[at + 1]?.[0]?.at)
      .join("\n")
      .trim();
    const isTwin = cuts.slice(0, at).some((other) => sectionOf(other, names).id === section.id);
    return { ...section, id: isTwin ? `${section.id} ${at}` : section.id, raw: at ? raw : "" };
  });
  return { names, sections: completed(sections), title: isTitled ? title.raw : "" };
};

const joined = (pieces: Piece[]): string =>
  pieces
    .map(({ isItem, raw }, at) => `${isItem && pieces[at - 1]?.isItem ? "\n" : "\n\n"}${raw}`)
    .join("")
    .replace(/^\n+/, "");

const written = ({ blocks, head, lead, raw }: RuleSection, { lines, names }: Written): string => {
  if (raw && lines.length === blocks.length && lines.every((line, at) => isSame(line, lineOf(blocks[at] ?? line))))
    return raw;
  const isList = !blocks.length || blocks.some((one) => one.isItem);
  const keep = (tail: string[]): Piece[] => tail.map((one) => ({ isItem: false, raw: one }));
  const left = new Set(blocks);
  const pieces = lines.flatMap((line): Piece[] => {
    const block = [...left].find((one) => isSame(line, lineOf(one)));
    if (!block) return [{ isItem: isList, raw: `${isList ? "- " : ""}${RuleTaker.write(line, names)}` }];
    left.delete(block);
    return [block, ...keep(block.tail)];
  });
  const all = [...keep(lead), ...pieces, ...[...left].flatMap(({ tail }) => keep(tail))];
  const [only] = lines;
  const isInline = head.startsWith("**") && all.length === 1 && !!only && !SPLIT.test(only.text);
  if (isInline) return `${head} ${RuleTaker.write(only, names)}`;
  return all.length ? [head, joined(all)].filter(Boolean).join("\n\n") : "";
};

/** The file again, where a part nobody changed stays as it was written and one left empty goes with its head. */
const write = ({ names, sections, title }: RuleText, lines: RuleLines): string =>
  `${[title, ...sections.map((one) => written(one, { lines: lines[one.id] ?? [], names }))].filter(Boolean).join("\n\n")}\n`;

const linesOf = ({ sections }: RuleText): RuleLines =>
  Object.fromEntries(sections.map(({ blocks, id }) => [id, blocks.map(lineOf)]));

/** True for a file with code or a table, which no line shows and every write keeps. */
const hasMore = ({ sections }: RuleText): boolean =>
  sections
    .flatMap(({ blocks, lead }) => [...lead, ...blocks.flatMap(({ tail }) => tail)])
    .some((one) => !one.trimStart().startsWith("<!--"));

/** What a file says under a head, as it is written there. */
const bodyOf = (text: string, name: string): string =>
  read(text)
    .sections.filter((one) => one.name.toLowerCase() === name.toLowerCase())
    .map(({ head, raw }) => raw.slice(head.length).trim())
    .join("\n");

export const RuleText = {
  LEAVES: LEAVES.name,
  OWNS: OWNS.name,
  bodyOf,
  hasMore,
  linesOf,
  read,
  write,
};
