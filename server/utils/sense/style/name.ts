import { extname } from "node:path";
import type { SenseFile, SenseSpot } from "../file.ts";
import { StyleBlocks } from "./block.ts";
import type { FoundLine } from "./search.ts";

/** A name that styles give to something. `isRule` where what it holds follows in braces. */
export interface StyleName {
  declares: (line: FoundLine) => boolean;
  isRule: boolean;
  text: string;
  uses: (line: FoundLine) => boolean;
}

const WEARS = /class|@apply|\b(?:clsx|cn|cva|twMerge)\(/i;

const literal = (name: string): string => name.replace(/[$.]/g, "\\$&");

const isQuoted = (before: string): boolean => (before.match(/["'`]/g)?.length ?? 0) % 2 === 1;

const valueOf = (name: string): StyleName => {
  const written = new RegExp(`(?<![\\w-])${literal(name)}["'\`\\]]*\\s*:(?!:)`);
  const whole = new RegExp(`(?<![\\w-])${literal(name)}(?![\\w-])`);
  const declares = ({ text }: FoundLine): boolean => written.test(text);
  return { declares, isRule: false, text: name, uses: (line) => whole.test(line.text) && !declares(line) };
};

const ruleOf = (name: string, { at, by }: { at: string; by: string }): StyleName => {
  const written = new RegExp(`${at}\\s+${literal(name)}(?![\\w-])`);
  const used = new RegExp(`${by}(?<![\\w-])${literal(name)}(?![\\w-])`);
  return {
    declares: ({ text }) => written.test(text),
    isRule: true,
    text: name,
    uses: ({ text }) => used.test(text),
  };
};

const classOf = (name: string, file: SenseFile): StyleName => {
  const selector = new RegExp(
    `\\.${literal(name)}(?![\\w-])[^;{]*(?:\\{|,\\s*$|$)|@utility\\s+${literal(name)}(?![\\w-])`,
  );
  const worn = new RegExp(`(?<=["'\`\\s:])${literal(name)}(?=["'\`\\s;!/])`);
  const blocks = StyleBlocks.of(file);
  return {
    declares: ({ line, path, text }) =>
      selector.test(text) &&
      (path === file.path ? blocks.some(({ from, to }) => from <= line && line <= to) : StyleBlocks.isStyle(path)),
    isRule: true,
    text: name,
    uses: ({ text }) => WEARS.test(text) && worn.test(text) && !text.includes("@utility"),
  };
};

/** What a name in a style, or in a class attribute, stands for. */
const of = (file: SenseFile, { name, row, start }: SenseSpot): StyleName | undefined => {
  const before = row.slice(0, start - 1);
  if (name.startsWith("--") || name.startsWith("$")) return valueOf(name);
  const isStyle = StyleBlocks.isStyle(file.path);
  if (extname(file.path) === ".less" && before.endsWith("@")) return valueOf(`@${name}`);
  if (/@(?:include|mixin)\s+(?:[\w-]+\.)?$/.test(before)) return ruleOf(name, { at: "@mixin", by: "@include.*" });
  if (/(?:@keyframes\s+|\banimation(?:-name)?:.*)$/.test(before))
    return ruleOf(name, { at: "@keyframes", by: "animation(?:-name)?:.*" });
  const isWritten = /@utility\s+$/.test(before) || (before.endsWith(".") && (isStyle || !isQuoted(before)));
  const isWorn = WEARS.test(row) && (isQuoted(before) || before.includes("@apply"));
  return isWritten || isWorn ? classOf(name, file) : undefined;
};

export const StyleNames = { of };
