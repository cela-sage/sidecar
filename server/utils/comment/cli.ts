import { stemOf } from "../../../lib/file.ts";
import { Resolve } from "../artifact/slug.ts";
import { Threads } from "./thread.ts";

export interface CommentsAsk {
  given: string;
  text?: string;
  reply?: string;
  resolve?: string;
  json?: boolean;
}

const comments = ({ given, text = "", reply, resolve, json }: CommentsAsk): string[] => {
  const path = Resolve.path(given);
  const n = reply ?? resolve;
  if (n) {
    const thread = Threads.reply({ path, n, body: text, resolve: !reply });
    return [`#${thread.n} is now ${thread.status}`];
  }
  const doc = Threads.read(path);
  return [json ? JSON.stringify(doc, undefined, 2) : Threads.render(doc, stemOf(path))];
};

export const Commands = { comments };
