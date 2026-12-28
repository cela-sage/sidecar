import { Spans } from "./spans.ts";

export type ImagePart = { kind: "text"; text: string } | { kind: "image"; number: number };

const SIZE = String.raw`original \d+x\d+, displayed at \d+x\d+[^\]\n]*`;
const SOURCE = new RegExp(String.raw`\[Image: source: ([^\]\n]+?)(?:,? ${SIZE})?\]`, "g");
const SIZED = new RegExp(String.raw`^(?:\s*\[Image: ${SIZE}\]\s*)+$`);
const MARKER = /\[Image #(\d+)\]/g;
const FILE_NUMBER = /\/(\d+)\.[^/.]+$/;

// A message of several images reaches us with its source lines joined, so the lines can be glued or separated.
const sourcesOf = (text: string): string[] => {
  const paths = [...text.matchAll(SOURCE)].map((hit) => hit[1] ?? "");
  return paths.length && !text.replace(SOURCE, "").trim() ? paths : [];
};

// Claude Code saves the Nth pasted image of a session as `<N>.<extension>`, and that is the only link from `[Image #N]` to its file.
const numberOf = (path: string): number | undefined => {
  const hit = FILE_NUMBER.exec(path);
  return hit ? Number(hit[1]) : undefined;
};

const isSizeNote = (text: string): boolean => SIZED.test(text);

const partsOf = (text: string): ImagePart[] =>
  Spans.cut({
    text,
    spans: Spans.of(text, MARKER),
    partOf: ({ hit }): ImagePart => ({ kind: "image", number: Number(hit[1]) }),
    wordsOf: (words) => ({ kind: "text", text: words }),
  });

export const PastedImages = { isSizeNote, numberOf, partsOf, sourcesOf };
