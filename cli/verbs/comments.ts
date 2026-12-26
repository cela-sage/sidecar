import z from "zod";
import { Args } from "../args.ts";
import { ServerCall } from "../client.ts";

const USAGE = 'usage: sidecar comments <slug> [--reply <n> "text"] [--resolve <n> ["what changed"]] [--json]';

const Lines = z.object({ lines: z.array(z.string()) });

const run = async (argv: string[]): Promise<number> => {
  const { positionals, values } = Args.read(argv, {
    text: ["reply", "resolve"],
    switches: ["json"],
  });
  const [given = "", text = ""] = positionals;
  if (!given) return (console.error(USAGE), 2);
  const { lines } = await ServerCall.onTask({
    slug: given,
    path: "comments",
    fields: { text, ...values },
    reply: Lines,
    isOnce: !!(values.reply ?? values.resolve),
  });
  console.log(lines.join("\n"));
  return 0;
};

export const CommentsCommand = { run };
