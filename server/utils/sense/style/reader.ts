import { sortBy, uniq } from "es-toolkit";
import { readTextSafe } from "../../../../lib/file.ts";
import type { CodeMistake, CodeName, CodeSpot } from "../../../../shared/types/code.ts";
import type { SenseFile, SenseSpot } from "../file.ts";
import type { SenseReader } from "../reader.ts";
import { StyleBlocks } from "./block.ts";
import { StyleNames, type StyleName } from "./name.ts";
import { StyleProperties } from "./property.ts";
import { StyleSearch, type FoundLine } from "./search.ts";

const MOST_VALUES = 3;
const MOST_ROWS = 14;

const mistakes = (file: SenseFile): Promise<CodeMistake[]> =>
  Promise.resolve(StyleBlocks.of(file).flatMap(StyleProperties.mistakes));

/** The lines that say what a name holds, from the nearest place with any, a rule of its own first. */
const declared = async (file: SenseFile, { declares, text }: StyleName): Promise<FoundLine[]> => {
  const all = (await StyleSearch.inCheckout(file, text)).filter(declares);
  const own = all.filter(({ path }) => path === file.path);
  const styles = all.filter(({ path }) => StyleBlocks.isStyle(path));
  const near = [own, styles].find((lines) => lines.length);
  const packed = near ? [] : (await StyleSearch.inPackages(file, text)).filter(declares);
  const found = near ?? (packed.length ? packed : all);
  const isOwn = ({ text: row }: FoundLine): boolean =>
    [`.${text} {`, `.${text},`, `@utility ${text} {`].some((words) => row.trimStart().startsWith(words));
  return sortBy(found, [(one) => !isOwn(one)]);
};

const rulesAt = (file: SenseFile, { line, path }: FoundLine): string => {
  const text = path === file.path ? file.text : (readTextSafe(path) ?? "");
  const rows = text.split("\n").slice(line - 1);
  let open = 0;
  const end = rows.findIndex((row) => {
    open += (row.match(/\{/g)?.length ?? 0) - (row.match(/\}/g)?.length ?? 0);
    return open <= 0 && row.includes("}");
  });
  const rule = rows.slice(0, end + 1);
  const indent = /^\s*/.exec(rule[0] ?? "")?.[0].length ?? 0;
  const shown = rule.length > MOST_ROWS ? [...rule.slice(0, MOST_ROWS - 1), " ".repeat(indent + 2) + "…"] : rule;
  return shown.map((row) => row.slice(indent)).join("\n");
};

const name = async (file: SenseFile, spot: SenseSpot): Promise<CodeName | undefined> => {
  const named = StyleNames.of(file, spot);
  if (!named) {
    const block = StyleBlocks.of(file).find(({ from, to }) => from <= spot.line && spot.line <= to);
    return block && StyleProperties.name(block, spot);
  }
  const lines = await declared(file, named);
  const [first] = lines;
  if (!first || lines.some(({ line, path }) => path === file.path && line === spot.line)) return undefined;
  const values = uniq(lines.map(({ text }) => text.trim())).slice(0, MOST_VALUES);
  return { code: named.isRule ? rulesAt(file, first) : values.join("\n"), language: "css" };
};

const spotIn = ({ line, path, text }: FoundLine, name: string): CodeSpot => ({
  column: Math.max(0, text.indexOf(name)) + 1,
  line,
  path,
});

const sources = async (file: SenseFile, spot: SenseSpot): Promise<CodeSpot[]> => {
  const named = StyleNames.of(file, spot);
  return named ? (await declared(file, named)).map((one) => spotIn(one, named.text)) : [];
};

const uses = async (file: SenseFile, spot: SenseSpot): Promise<CodeSpot[]> => {
  const named = StyleNames.of(file, spot);
  if (!named) return [];
  return (await StyleSearch.inCheckout(file, named.text)).filter(named.uses).map((one) => spotIn(one, named.text));
};

/** CSS, SCSS and Less, in their own files and in the style blocks of a page or a component, and the classes worn there. */
export const Style: SenseReader = { mistakes, name, sources, uses };
