import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { decode, encode, type SourceMapSegment } from "@jridgewell/sourcemap-codec";
import z from "zod";
import { Json } from "../../lib/json.ts";

const Whole = z.object({
  mappings: z.string(),
  sourceRoot: z.string().optional(),
  sources: z.array(z.string().nullable()),
});

export interface TrimSourceMapOptions {
  from: string;
  repo: string;
  to: string;
}

const OWN = /^(app|desktop|lib|modules|server|shared)\/(?!.*node_modules)/;

// A whole map holds every library and column and takes 100 MB to read, where the log asks only for a line of Sidecar's own code.
const trim = ({ from, repo, to }: TrimSourceMapOptions): void => {
  const whole = Json.parse(Whole, readFileSync(from, "utf8"));
  if (!whole) throw new Error(`${from} is no source map`);
  const paths = whole.sources.map((source) => {
    const [file = ""] = (source ?? "").split("?");
    const path = relative(repo, resolve(dirname(from), whole.sourceRoot ?? "", file));
    return OWN.test(path) ? path : undefined;
  });
  const sources = new Map<string, number>();
  const indexOf = (path: string): number => {
    const index = sources.get(path) ?? sources.size;
    sources.set(path, index);
    return index;
  };
  const lines = decode(whole.mappings).map((segments) => {
    let last: string | undefined;
    return segments.flatMap(([column, source = -1, line = 0]): SourceMapSegment[] => {
      const path = paths[source];
      const place = path ? `${path}:${line}` : "";
      if (place === last) return [];
      last = place;
      return [path ? [column, indexOf(path), line, 0] : [column]];
    });
  });
  mkdirSync(dirname(to), { recursive: true });
  writeFileSync(to, JSON.stringify({ mappings: encode(lines), names: [], sources: [...sources.keys()], version: 3 }));
};

export const LogSourceMap = { trim };
