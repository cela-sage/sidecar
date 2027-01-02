import { extname } from "node:path";
import type { SenseFile } from "../file.ts";

export type StyleLanguage = "css" | "less" | "scss";

/** The styles of a file from line `from` to line `to`. `text` is as long as the whole file, with the rest of it blank. */
export interface StyleBlock {
  from: number;
  language: StyleLanguage;
  text: string;
  to: number;
}

const LANGUAGES: Record<string, StyleLanguage> = { ".css": "css", ".less": "less", ".scss": "scss" };
const BLOCK = /(<style\b([^>]*)>)([\s\S]*?)<\/style>/g;
const VUE_BLOCK = /^(<style\b([^>]*)>)([\s\S]*?)^<\/style>/gm;

const blank = (text: string): string => text.replace(/[^\n]/g, " ");
const isStyle = (path: string): boolean => extname(path) in LANGUAGES;
const linesIn = (text: string): number => text.split("\n").length;

const of = ({ path, text }: Pick<SenseFile, "path" | "text">): StyleBlock[] => {
  const language = LANGUAGES[extname(path)];
  if (language) return [{ from: 1, language, text, to: linesIn(text) }];
  const isVue = extname(path) === ".vue";
  if (!isVue && ![".htm", ".html"].includes(extname(path))) return [];
  return [...text.matchAll(isVue ? VUE_BLOCK : BLOCK)].map(
    ({ 1: tag = "", 2: attributes = "", 3: styles = "", index }) => {
      const start = index + tag.length;
      const [, lang = "css"] = /\blang="(\w+)"/.exec(attributes) ?? [];
      return {
        from: linesIn(text.slice(0, start)),
        language: LANGUAGES[`.${lang}`] ?? "css",
        text: blank(text.slice(0, start)) + styles + blank(text.slice(start + styles.length)),
        to: linesIn(text.slice(0, start + styles.length)),
      };
    },
  );
};

export const StyleBlocks = { isStyle, of };
