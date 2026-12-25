import { Spans } from "./spans.ts";

export type ImagePart = { kind: "text"; text: string } | { kind: "image"; number: number };

const SOURCE = /\[Image: source: ([^\]\n]+)\]/g;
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

const partsOf = (text: string): ImagePart[] =>
  Spans.cut({
    text,
    spans: Spans.of(text, MARKER),
    partOf: ({ hit }): ImagePart => ({ kind: "image", number: Number(hit[1]) }),
    wordsOf: (words) => ({ kind: "text", text: words }),
  });

export const PastedImages = { numberOf, partsOf, sourcesOf };
