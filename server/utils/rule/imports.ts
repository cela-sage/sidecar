import { dirname, resolve } from "node:path";
import { isInside, readTextSafe } from "../../../lib/file.ts";
import { RuleStore } from "../../../lib/rule/store.ts";
import { expandHome, realOf } from "../../../lib/sidecar/paths.ts";
import { Plain } from "../../../shared/utils/plain.ts";

const MAX_HOPS = 4;
const IMPORT = /(?:^|\s)@((?:\\ |[^\s\\])+)/g;
const CLOSING = /[.,;:!?)\]]+$/;

export interface RuleSource {
  path: string;
  text: string;
}

export interface ImportsAsk {
  from: RuleSource;
  folder: string;
}

interface Walk extends ImportsAsk {
  hops: number;
  seen: Set<string>;
}

const read = (path: string): RuleSource | undefined => {
  const text = RuleStore.bodyOf({ text: readTextSafe(path) ?? "" });
  return text && !text.includes("\0") ? { path, text } : undefined;
};

/** Claude Code reads a path from where the file really is, so a linked CLAUDE.md names what stands beside its target. */
const namedIn = ({ path, text }: RuleSource): string[] =>
  [...Plain.besideCode(text).matchAll(IMPORT)].map(([, named = ""]) => {
    const [file = ""] = named.replaceAll("\\ ", " ").split("#");
    return realOf(resolve(dirname(realOf(path)), expandHome(file.replace(CLOSING, ""))));
  });

const walk = ({ folder, from, hops, seen }: Walk): RuleSource[] =>
  namedIn(from).flatMap((path) => {
    if (!hops || seen.has(path) || !isInside(folder, path)) return [];
    seen.add(path);
    const one = read(path);
    return one ? [one, ...walk({ folder, from: one, hops: hops - 1, seen })] : [];
  });

/** Only from inside the folder, because Claude Code asks the user before one brings in a file from elsewhere. */
const of = (ask: ImportsAsk): RuleSource[] =>
  walk({ ...ask, folder: realOf(ask.folder), hops: MAX_HOPS, seen: new Set([realOf(ask.from.path)]) });

export const RuleImports = { of, read };
