import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export interface NameHit {
  file: string;
  line: number;
  word: string;
}

const hash = (word: string): string => createHash("sha256").update(word).digest("hex").slice(0, 16);

// Hashed, because a list of the names themselves would put them in the tree this check keeps them out of.
const ANY_CASE = new Set([
  "7a4be5c75ccdd98c",
  "e539cb6d872a97e5",
  "c497ece874cbb6e5",
  "5d7f507c435e4e83",
  "7c8ccc86c11654af",
  "1630418519dd43ea",
  "39de0a82202d2324",
  "9897619f58076267",
  "7d0882368a241e53",
  "1131204124b1c4a4",
  "6be144997f05f457",
  "0bc0b7fb6c20296b",
  "97d35e7f47492454",
  "9d4a1add19238b8a",
  "05b9115df05a2a46",
  "caa915ff212f314b",
  "5009773edb072003",
  "967e85d7fc79182f",
  "bc48d2a1716c729e",
  "4e66e1ab70a62224",
  "a371a2f4f0060e00",
  "108cf8e7a6697c34",
  "f9ed472a8e50e6bf",
  "1693d5f6bdf3efe3",
  "ffc2fda784879828",
  "cbe370481704cef0",
]);
const EXACT_CASE = new Set(["6b619fd26b0ed290", "9f2a9c895df3495a"]);
const TICKET = /\b(?:AI|XO)-\d{2,}\b/g;
const WORD = /[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/gu;
const OWNER = "7c8ccc86c11654af";
const OWNER_MAY_APPEAR = new Set(["LICENSE", ".claude-plugin/plugin.json"]);

const piecesOf = (word: string): string[] => [word, ...word.split("-"), ...word.split(/-|(?<=\p{Ll})(?=\p{Lu})/u)];

const isAnyCase = (word: string): boolean => {
  const lower = word.toLowerCase();
  return ANY_CASE.has(hash(lower)) || ANY_CASE.has(hash(lower.replace(/s$/, "")));
};

const namesIn = (text: string): string[] => {
  const tickets = text.match(TICKET) ?? [];
  const words = (text.match(WORD) ?? []).flatMap((word) => [...new Set(piecesOf(word))]);
  return [...tickets, ...words.filter((word) => EXACT_CASE.has(hash(word)) || isAnyCase(word))];
};

// A minifier names variables with two capitals, so a two-letter name there means nothing.
const namesInBuilt = (text: string): string[] => [
  ...(text.match(TICKET) ?? []),
  ...(text.match(WORD) ?? []).flatMap((word) => [...new Set(piecesOf(word))]).filter(isAnyCase),
];

const isAllowed = (file: string, word: string): boolean =>
  hash(word.toLowerCase()) === OWNER && OWNER_MAY_APPEAR.has(file);

const scanFile = (root: string, file: string): NameHit[] => {
  const body = readFileSync(join(root, file));
  const read = file.startsWith(".output/") ? namesInBuilt : namesIn;
  const fromPath = read(file).map((word) => ({ file, line: 0, word }));
  const fromLines = body.includes(0)
    ? []
    : body
        .toString("utf8")
        .split("\n")
        .flatMap((text, at) => read(text).map((word) => ({ file, line: at + 1, word })));
  return [...fromPath, ...fromLines].filter(({ word }) => !isAllowed(file, word));
};

const scan = (root: string, files: string[]): NameHit[] => files.flatMap((file) => scanFile(root, file));

const tracked = (root: string): string[] =>
  execFileSync("git", ["-C", root, "ls-files", "-z", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" })
    .split("\0")
    .filter((file) => file && existsSync(join(root, file)));

export const Names = { in: namesIn, scan, tracked };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const root = process.cwd();
  const hits = scan(root, tracked(root));
  for (const { file, line, word } of hits) console.log(`${file}:${line}  ${word}`);
  console.log(hits.length ? `${hits.length} names in ${new Set(hits.map(({ file }) => file)).size} files` : "no names in the tree");
  process.exit(hits.length ? 1 : 0);
}
