import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../lib/sidecar/refusal.ts";
import { ServerCall } from "../client.ts";

const USAGE = `usage: sidecar agent dismiss <@name|key> [--project <key>]
Removes one conversation. The Assistant removes any agent of --project, a Domain Lead the Accountable Leads, Individual Contributors and Solution Lead seated in its own domain, and an Accountable Lead the Individual Contributors of its own team, each after the user's Touch ID. The user's own terminal removes it at once.`;

const Said = z.object({ said: z.string() });

const agent = async (argv: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { project: { type: "string" } },
  });
  const [verb, given] = positionals;
  if (verb !== "dismiss" || !given?.trim()) throw new Refusal(USAGE, 2);
  const { said } = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/agent/dismiss",
    body: { session: ServerCall.sessionOf(), given, ...(values.project ? { project: values.project } : {}) },
    reply: Said,
    isOnce: true,
  });
  console.log(said);
  return 0;
};

const run = (argv: string[]): Promise<number> =>
  agent(argv).catch((error: unknown) => {
    if (!(error instanceof Refusal)) throw error;
    console.error(error.message);
    return error.code;
  });

export const AgentCommand = { run };
