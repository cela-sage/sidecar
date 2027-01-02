import { fileURLToPath } from "node:url";
import z from "zod";
import type { CodeSpot } from "../../../../shared/types/code.ts";

const Point = z.object({ character: z.number(), line: z.number() });
const Range = z.object({ end: Point, start: Point });

const Place = z.object({ range: Range, uri: z.string() }).transform(({ range: { start }, uri }): CodeSpot => ({
  column: start.character + 1,
  line: start.line + 1,
  path: uri.startsWith("file:") ? fileURLToPath(uri) : uri,
}));

/** What a language server answers, with lines and columns counted from 1 as the editor does. */
export const LanguageShapes = {
  Hover: z.object({ contents: z.object({ value: z.string() }) }).nullish(),
  Places: z
    .union([z.array(Place), Place])
    .nullish()
    .transform((found) => [found ?? []].flat()),
};
