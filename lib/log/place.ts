import { readFileSync } from "node:fs";
import { SourceMap } from "node:module";
import { fileURLToPath } from "node:url";
import { uniq } from "es-toolkit";
import { parseStack } from "error-stack-parser-es/lite";
import z from "zod";
import type { LogPlace } from "../../shared/types/log.ts";
import { filled } from "../../shared/utils/filled.ts";
import { readTextSafe } from "../file.ts";
import { Json } from "../json.ts";

export interface PlacedFrame {
  column: number;
  /** The built file, whose source map sits beside it. */
  file: string;
  line: number;
}

const Kept = z.object({
  mappings: z.string(),
  names: z.array(z.string()),
  sources: z.array(z.string()),
  version: z.number(),
});

const TRAIL = 8;
// A map names a file from where the build lies, and only Sidecar's own folders are told.
const SOURCE = /^(?:\.\.\/)*((?:app|desktop|lib|modules|server|shared)\/.+)$/;
// What every error or request passes through, so it says nothing about where one began.
const PASSED = [
  "app/composables/api/action.ts",
  "app/plugins/log.client.ts",
  "app/utils/log.ts",
  "lib/command.ts",
  "lib/git.ts",
  "lib/log/",
  "lib/pace.ts",
  "server/utils/route.ts",
  "shared/api/request.ts",
];
const LIBRARY = /.*\/node_modules\/((?:@[\w.-]+\/)?[\w.-]+)\//;

const maps = new Map<string, SourceMap | undefined>();

const read = (file: string): SourceMap | undefined => {
  const kept = Json.parse(Kept, readTextSafe(`${file}.map`));
  return kept && new SourceMap({ ...kept, file: "", sourceRoot: "", sourcesContent: [] });
};

const mapOf = (file: string): SourceMap | undefined => {
  if (!maps.has(file)) maps.set(file, read(file));
  return maps.get(file);
};

const sourceOf = ({ column, file, line }: PlacedFrame): string | undefined => {
  const found = mapOf(file)?.findEntry(line - 1, column - 1);
  if (!found || !("originalSource" in found) || found.generatedLine !== line - 1) return undefined;
  const source = SOURCE.exec(found.originalSource)?.[1];
  return source && `${source}:${found.originalLine + 1}`;
};

// A library's own frame is told by its name, so an error Sidecar's code never touched still says whose it is.
const libraryOf = ({ file }: PlacedFrame): string | undefined => LIBRARY.exec(file)?.[1];

const of = (frames: PlacedFrame[]): LogPlace => {
  const own = uniq(frames.flatMap((frame) => sourceOf(frame) ?? [])).filter(
    (source) => !PASSED.some((path) => source.startsWith(path)),
  );
  const [place = frames.map(libraryOf).find(Boolean), ...trail] = own.slice(0, TRAIL);
  return { ...filled({ place }), ...(trail.length ? { trail } : {}) };
};

// The message stands above the frames and can hold lines that read as frames, so it is cut out first.
const framesOf = ({ message, stack = "" }: Error): PlacedFrame[] =>
  parseStack(stack.replace(message, "")).flatMap(({ col, file, line }) => {
    if (!file || !line || !col) return [];
    return [{ column: col, file: file.startsWith("file:") ? fileURLToPath(file) : file, line }];
  });

/** Whether Sidecar's built code holds this very sentence, so it was written there and nothing was filled into it. */
const isWritten = (sentence: string, frames: PlacedFrame[]): boolean =>
  sentence.includes(" ") &&
  uniq(frames.filter(({ file }) => mapOf(file)).map(({ file }) => file)).some((file) => {
    const code = readFileSync(file, "utf8");
    return ['"', "'", "`"].some((quote) => code.includes(`${quote}${sentence}${quote}`));
  });

export const LogPlaces = { framesOf, isWritten, of };
