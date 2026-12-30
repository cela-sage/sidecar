import { Refusal } from "../../lib/refusal.ts";
import { filled } from "../../shared/utils/filled.ts";
import { Args } from "../args.ts";
import { ServerCall } from "../client.ts";

const USAGE = 'usage: sidecar comments <slug> [--reply <n> "text"] [--resolve <n> ["what changed"]]';

const run = async (argv: string[]): Promise<number> => {
  const { positionals, values } = Args.read(argv, { text: ["reply", "resolve"] });
  const [page, text] = positionals;
  if (!page) throw new Refusal(USAGE, 2);
  const n = values.reply ?? values.resolve;
  const answer = { n: Number(n), ...filled({ text, resolve: !values.reply }) };
  return ServerCall.tool("comments", { page: ServerCall.givenOf(page), ...(n ? { answers: [answer] } : {}) });
};

export const CommentsCommand = { run };
