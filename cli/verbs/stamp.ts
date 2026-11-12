import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../lib/sidecar/refusal.ts";
import { ServerCall } from "../client.ts";

const USAGE =
  "sidecar stamp <slug> [--title t] [--description d] [--project p] [--state s] [--lead key] writes the stamp a workstream's lane reads, at the top of ~/.claude/sidecar/artifacts/<slug>.md";

const Stamped = z.object({ path: z.string() });

const stamp = async (argv: string[]): Promise<number> => {
  const { values, positionals } = parseArgs({
    args: argv,
    options: {
      title: { type: "string" },
      description: { type: "string" },
      project: { type: "string" },
      state: { type: "string" },
      lead: { type: "string" },
      help: { type: "boolean" },
    },
    allowPositionals: true,
  });
  const { help, ...fields } = values;
  const [slug] = positionals;
  if (help) return (console.log(USAGE), 0);
  if (!slug) return (console.error(USAGE), 2);
  const { path } = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/stamp",
    body: { slug, ...fields },
    reply: Stamped,
    isOnce: true,
  });
  console.log(path);
  return 0;
};

const run = (argv: string[]): Promise<number> =>
  stamp(argv).catch((error: unknown) => {
    if (!(error instanceof Refusal)) throw error;
    console.error(error.message);
    return error.code;
  });

export const StampCommand = { run };
