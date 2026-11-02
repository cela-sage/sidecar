import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { join } from "node:path";
import type { H3Event } from "h3";
import { Sidecar } from "../../lib/sidecar/paths.ts";

// Right after whichever opening tags the page has, so nothing runs before it and a doctype keeps standards mode.
const OPENING =
  /^\s*(?:<!--[\s\S]*?-->\s*)*(?:<!doctype[^>]*>\s*)?(?:<!--[\s\S]*?-->\s*)*(?:<html\b[^>]*>\s*)?(?:<head\b[^>]*>)?/i;

let script: string | undefined;
const scriptOf = (): string =>
  (script ??= stripTypeScriptTypes(readFileSync(join(Sidecar.root(), "lib", "web", "page", "framed.ts"), "utf8")));

const stamp = (html: string): string => html.replace(OPENING, (opening) => `${opening}<script>${scriptOf()}</script>`);

const isAsked = (event: H3Event): boolean => !!getQuery(event).framed;

const of = (event: H3Event, html: string): string => (isAsked(event) ? stamp(html) : html);

export const FramedPage = { isAsked, of, stamp };
