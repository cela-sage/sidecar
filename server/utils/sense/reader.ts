import { extname } from "node:path";
import type { CodeMistake, CodeName, CodeSpot } from "../../../shared/types/code.ts";
import type { SenseFile, SenseSpot } from "./file.ts";
import { Markup } from "./markup.ts";
import { Style, StyleBlocks } from "./style/index.ts";
import { TypeScript } from "./typescript.ts";

/** What reads one kind of code. The paths it answers are whole. */
export interface SenseReader {
  mistakes: (file: SenseFile) => Promise<CodeMistake[]>;
  name: (file: SenseFile, at: SenseSpot) => Promise<CodeName | undefined>;
  sources: (file: SenseFile, at: SenseSpot) => Promise<CodeSpot[]>;
  uses: (file: SenseFile, at: SenseSpot) => Promise<CodeSpot[]>;
}

const READERS: Record<string, SenseReader[]> = {
  ".css": [Style],
  ".htm": [Markup, Style],
  ".html": [Markup, Style],
  ".less": [Style],
  ".scss": [Style],
  ".vue": [TypeScript, Style],
};

/** The readers of a file, the first to ask first. None for a language that nothing here reads. */
const of = ({ path }: SenseFile): SenseReader[] =>
  READERS[extname(path)] ?? (TypeScript.reads(path) ? [TypeScript, Style] : []);

/** In a style block only a class is for Vue's reader too, which knows where the template wears it. */
const at = (file: SenseFile, { line, row, start }: SenseSpot): SenseReader[] => {
  const isStyle = StyleBlocks.of(file).some(({ from, to }) => from <= line && line <= to);
  return isStyle && row[start - 2] !== "." ? [Style] : of(file);
};

export const Readers = { at, of };
