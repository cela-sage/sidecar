import { resolve } from "node:path";
import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../lib/refusal.ts";
import { ServerCall } from "../client.ts";
import { filled } from "../../shared/utils/filled.ts";

const USAGE = 'usage: sidecar comments <slug> [--reply <n> "text"] [--resolve <n> ["what changed"]] [--json]';

const Lines = z.object({ lines: z.array(z.string()) });

const comments = async (argv: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      reply: { type: "string" },
      resolve: { type: "string" },
      json: { type: "boolean" },
      ingest: { type: "string" },
      "no-ingest": { type: "boolean" },
    },
  });
  const [given = "", text = ""] = positionals;
  if (!given) return (console.error(USAGE), 2);
  const { "no-ingest": noIngest, ingest, ...rest } = values;
  const body = {
    given: ServerCall.givenOf(given),
    text,
    ...rest,
    ...(ingest ? { ingest: resolve(ingest) } : {}),
    ...filled({ noIngest }),
  };
  const { lines } = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/comments",
    body,
    reply: Lines,
    isOnce: !!(values.reply ?? values.resolve),
  });
  console.log(lines.join("\n"));
  return 0;
};

const run = (argv: string[]): Promise<number> =>
  comments(argv).catch((error: unknown) => {
    if (!(error instanceof Refusal)) throw error;
    console.error(error.message);
    return error.code;
  });

export const CommentsCommand = { run };
