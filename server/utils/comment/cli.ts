import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, extname, join } from "node:path";
import { isFile } from "../../../lib/file.ts";
import { pyJson, pyStr } from "../../../lib/text.ts";
import { openRecord } from "../web/records.ts";
import { parseTarget } from "../../../lib/web/target.ts";
import { ArtifactLists } from "../../../lib/artifact/list.ts";
import { Refusal } from "../../../lib/refusal.ts";
import { Resolve } from "../artifact/slug.ts";
import { Threads } from "./thread.ts";

export interface CommentsAsk {
  given: string;
  text?: string;
  reply?: string;
  resolve?: string;
  json?: boolean;
  ingest?: string;
  noIngest?: boolean;
}

const stem = (file: string): string => basename(file, extname(file));

const urlGiven = (given: string): URL | undefined => {
  if (/\.(canvas|html|ipynb|md)$/.test(given) || /^[/~.]/.test(given)) return undefined;
  const isUrl =
    /^[a-z][a-z0-9+.-]*:\/\//i.test(given) || /^[^\s/:]+(\.[^\s/.:]+)+(:\d+)?(\/|$)|^[^\s/:]+:\d+(\/|$)/.test(given);
  return isUrl ? parseTarget(given) : undefined;
};

const dropped = (slug: string): string | undefined => {
  const hit = join(homedir(), "Downloads", `${slug}.comments.json`);
  return isFile(hit) ? hit : undefined;
};

const comments = ({ given, text = "", reply, resolve, json, ingest, noIngest }: CommentsAsk): string[] => {
  const path = Resolve.path(given);
  const n = reply ?? resolve;
  if (n) {
    const thread = Threads.reply({ path, n, body: text, resolve: !reply });
    return [`#${pyStr(thread.n)} is now ${pyStr(thread.status)}`];
  }
  const source = ingest ?? dropped(stem(path));
  const took: string[] = [];
  if (source && !noIngest) {
    if (!isFile(source)) throw new Refusal(`no such file: ${source}`);
    const [added, total] = Threads.ingest(path, JSON.parse(readFileSync(source, "utf8")));
    took.push(`took ${added} new comment(s) from ${source}, ${total} total`);
  }
  const doc = Threads.read(path);
  return [...took, json ? pyJson({ value: doc, ascii: false, indent: 2 }) : Threads.render(doc, stem(path))];
};

const artifact = (given: string, key?: string): string => {
  const site = urlGiven(given);
  if (!site) {
    try {
      return Resolve.slug(Resolve.path(given, key));
    } catch {
      return given;
    }
  }
  const { record } = openRecord({ reuse: ArtifactLists.entries(key), url: site });
  ArtifactLists.record(record.slug, key);
  return record.slug;
};

export const Commands = { artifact, comments };
