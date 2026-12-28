import { markdownItComponents } from "comark/plugins/components";
import { difference, uniq } from "es-toolkit";
import { createMarkdownExit, type Token } from "markdown-exit";
import { FileKind } from "../../file.ts";
import { filled } from "../../filled.ts";
import { InkRegistry } from "../../markdown/registry.ts";
import { SvgFences } from "../../markdown/svg.ts";
import { PressCards } from "../../press/card.ts";

export type MessagePieceKind = "attached" | "card" | "media" | "page" | "row" | "words";

export interface MessagePiece {
  above: string;
  isNamed?: true;
  kind: MessagePieceKind;
  text: string;
}

export interface MessagePiecesOptions {
  isTyped?: boolean;
  pageOf?: (name: string) => string | undefined;
}

interface Cut {
  end: number;
  isNamed?: true;
  isJoining?: boolean;
  kind: Exclude<MessagePieceKind, "words"> | "rule";
  start: number;
  text?: string;
}

type Added = Pick<Cut, "end" | "isNamed" | "text"> & { kind: MessagePieceKind };

interface Block {
  inside: Token[];
  map: [number, number];
  open: Token;
}

const SHORT_LINES = 8;

const BUBBLES = { own: "row", shared: "attached" } as const;
const LANGUAGES = new Set(InkRegistry.names.flatMap((name) => InkRegistry.of(name)?.language ?? []));

const typed = createMarkdownExit({ html: false });
const written = createMarkdownExit({ html: false }).use(markdownItComponents);

const isShort = ({ content, info }: Token): boolean => {
  const language = info.trim();
  return !/\s/.test(language) && !LANGUAGES.has(language) && content.trimEnd().split("\n").length <= SHORT_LINES;
};

const srcOf = (image: Token): string => decodeURI(image.attrGet("src") ?? "");

const isForeign = (token: Token): boolean => token.type === "image" && !FileKind.isShown(srcOf(token));

const isDrawn = (token: Token): boolean => {
  const { children, tag, type } = token;
  if (type === "fence" || type === "code_block") return !isShort(token);
  if (type === "mdc_block_shorthand") return InkRegistry.of(tag)?.form === "block";
  return type === "table_open" || type === "mdc_block_open" || !!children?.some(isForeign);
};

const blocksIn = (tokens: Token[]): Block[] => {
  const blocks: Block[] = [];
  for (const token of tokens) {
    if (!token.level && token.nesting >= 0 && token.map) blocks.push({ inside: [], map: token.map, open: token });
    else blocks.at(-1)?.inside.push(token);
  }
  return blocks;
};

const partCut = ({ map: [start, end], open }: Block, lines: string[]): Cut[] => {
  if (lines[end]?.trim() !== open.markup) return [];
  const at = { end: end + 1, start };
  if (open.info === "button" || PressCards.isAsk(open.info))
    return [{ ...at, isJoining: open.info === "button", kind: "card" }];
  const bubble = InkRegistry.of(open.info)?.bubble;
  return [{ ...at, isJoining: bubble === "shared", kind: bubble ? BUBBLES[bubble] : "attached" }];
};

const isBreak = ({ type }: Token): boolean => type === "softbreak" || type === "hardbreak";

const linesIn = (children: Token[]): Token[][] => {
  const lines: Token[][] = [[]];
  for (const child of children) {
    if (isBreak(child)) lines.push([]);
    else if (child.type !== "text" || child.content.trim()) lines.at(-1)?.push(child);
  }
  return lines;
};

const namesIn = ([first, second, ...rest]: Token[]): string[] => {
  if (first?.type === "link_open" && rest.length === 1) return [second?.content ?? "", first.attrGet("href") ?? ""];
  if (!first || second) return [];
  return [first.type === "image" ? srcOf(first) : first.content.trim()];
};

const mediaIn = (tokens: Token[]): string[] =>
  uniq(
    tokens.flatMap((token) => {
      if (token.type !== "image" && token.type !== "code_inline") return [];
      const path = token.type === "image" ? srcOf(token) : token.content;
      return FileKind.isShown(path) ? [path] : [];
    }),
  );

// A name that fills its line is what it names, and one inside a sentence stays there with what it names below.
const namedCuts = ({ inside, map: [start, end], open }: Block, { pageOf }: MessagePiecesOptions): Cut[] => {
  const children = inside.flatMap((token) => token.children ?? []);
  const lines = open.type === "paragraph_open" ? linesIn(children) : [];
  const alone = lines.length === end - start ? lines : [];
  const cuts = alone.flatMap((line, nth): Cut[] => {
    const at = { end: start + nth + 1, start: start + nth };
    const names = namesIn(line);
    const page = names.map((name) => pageOf?.(name)).find(Boolean);
    if (page) return [{ ...at, kind: "page", text: page }];
    const [name = ""] = names;
    const isWhole = line[0]?.type === "image" || (name.startsWith("/") && names.length === 1);
    return isWhole && FileKind.isShown(name) ? [{ ...at, isJoining: true, kind: "media", text: name }] : [];
  });
  const named = difference(
    mediaIn(children),
    cuts.map(({ text = "" }) => text),
  );
  if (!named.length) return cuts;
  return [...cuts, { end, isNamed: true, kind: "media", start: end, text: named.join("\n") }];
};

const cutsIn = (lines: string[], options: MessagePiecesOptions): Cut[] =>
  blocksIn((options.isTyped ? typed : written).parse(lines.join("\n"), {})).flatMap((block): Cut[] => {
    const [start, end] = block.map;
    if (block.open.type === "hr") return [{ end, kind: "rule", start }];
    if (block.open.type === "mdc_block_open") return partCut(block, lines);
    if ([block.open, ...block.inside].some(isDrawn)) return [{ end, kind: "attached", start }];
    return options.isTyped ? [] : namedCuts(block, options);
  });

// Parts written one after the other share a bubble, as buttons share a card, until words stand between them.
const joined = (cuts: Cut[], lines: string[]): Cut[] => {
  const out: Cut[] = [];
  for (const cut of cuts) {
    const last = out.at(-1);
    const isTouching = !!last && !lines.slice(last.end, cut.start).some((line) => line.trim());
    if (!isTouching || last.kind !== cut.kind || !last.isJoining || !cut.isJoining) {
      out.push({ ...cut });
      continue;
    }
    last.end = cut.end;
    if (last.text && cut.text) last.text += `\n${cut.text}`;
  }
  return out;
};

/** What each bubble of a message holds: words with their formatting, or one thing that is no words. */
const of = (text: string, options: MessagePiecesOptions = {}): MessagePiece[] => {
  const lines = (options.isTyped ? text : SvgFences.of(text)).split("\n");
  const pieces: MessagePiece[] = [];
  let from = 0;
  const add = ({ end: to, isNamed, kind, text: said = lines.slice(from, to).join("\n") }: Added): void => {
    const piece = said.replace(/^(?:[ \t]*\n)+/, "").trimEnd();
    if (piece) pieces.push({ above: lines.slice(0, from).join("\n"), kind, text: piece, ...filled({ isNamed }) });
    from = to;
  };
  for (const { kind, start, ...cut } of joined(cutsIn(lines, options), lines)) {
    add({ end: start, kind: "words" });
    if (kind === "rule") from = cut.end;
    else add({ ...cut, kind });
  }
  add({ end: lines.length, kind: "words" });
  return pieces;
};

export const MessagePieces = { of };
