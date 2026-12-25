import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../lib/refusal.ts";
import { ServerCall } from "../client.ts";
import { filled } from "../../shared/utils/filled.ts";

const USAGE = `usage: sidecar rule <project> [--domain d | --team t] [--from <file|-> | --from-folders]
  (no flag)       print the rule of the project, the domain or the team
  --from <file>   write it from a file, or stdin with -, which loads it into agents
  --from-folders  write a project rule that has none from the folders' CLAUDE.md files`;

const Shown = z.object({ text: z.string() });

const rule = async (args: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      domain: { type: "string" },
      team: { type: "string" },
      from: { type: "string" },
      "from-folders": { type: "boolean" },
    },
  });
  const [project] = positionals;
  if (!project) return (console.log(USAGE), 0);
  const { domain, team, from } = values;
  const isFromFolders = !!values["from-folders"];
  const body = {
    project,
    ...filled({ domain, team }),
    ...(from ? { written: { text: readFileSync(from === "-" ? 0 : from, "utf8") } } : {}),
    ...filled({ isFromFolders }),
  };
  const shown = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/rule",
    body,
    reply: Shown,
    isOnce: !!from || isFromFolders,
  });
  if (from) return (console.log(`saved the rule of ${team ?? domain ?? project}`), 0);
  if (shown.text) process.stdout.write(shown.text.endsWith("\n") ? shown.text : `${shown.text}\n`);
  return 0;
};

const run = (args: string[]): Promise<number> =>
  rule(args).catch((error: unknown) => {
    if (!(error instanceof Refusal)) throw error;
    console.error(error.message);
    return error.code;
  });

export const RuleCommand = { run };
