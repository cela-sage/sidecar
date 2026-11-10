import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../lib/sidecar/refusal.ts";
import { ServerCall } from "../client.ts";

const USAGE = `usage: sidecar rule <project> [--domain d | --team t] [--from <file|-> | --draft]
  (no flag)      print the rule of the project, the domain or the team
  --from <file>  write it from a file, or stdin with -, which clears a draft and loads it into agents
  --draft        draft the project rule from the folders' CLAUDE.md files, which loads into no agent until saved`;

const Shown = z.object({ text: z.string(), isDraft: z.boolean() });

const rule = async (args: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: {
      domain: { type: "string" },
      team: { type: "string" },
      from: { type: "string" },
      draft: { type: "boolean" },
    },
  });
  const [project] = positionals;
  if (!project) return (console.log(USAGE), 0);
  const { domain, team, from, draft } = values;
  const body = {
    project,
    ...(domain ? { domain } : {}),
    ...(team ? { team } : {}),
    ...(from ? { written: { text: readFileSync(from === "-" ? 0 : from, "utf8") } } : {}),
    ...(draft ? { isDrafted: true } : {}),
  };
  const shown = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/rule",
    body,
    reply: Shown,
    isOnce: !!(from || draft),
  });
  if (from) return (console.log(`saved the rule of ${team ?? domain ?? project}`), 0);
  if (shown.isDraft) console.error("this is a draft, so it loads into no agent until it is saved with --from");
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
