import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { isFile, stemOf } from "../../../lib/file.ts";
import { pyJson, pyStr } from "../../../lib/text.ts";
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
  const source = ingest ?? dropped(stemOf(path));
  const took: string[] = [];
  if (source && !noIngest) {
    if (!isFile(source)) throw new Refusal(`no such file: ${source}`);
    const [added, total] = Threads.ingest(path, JSON.parse(readFileSync(source, "utf8")));
    took.push(`took ${added} new comment(s) from ${source}, ${total} total`);
  }
  const doc = Threads.read(path);
  return [...took, json ? pyJson({ value: doc, ascii: false, indent: 2 }) : Threads.render(doc, stemOf(path))];
};

export const Commands = { comments };
