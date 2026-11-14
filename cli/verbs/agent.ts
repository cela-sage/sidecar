import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../lib/sidecar/refusal.ts";
import { ServerCall } from "../client.ts";

const USAGE = `usage: sidecar agent dismiss <@name|key>... --reason "<why>" [--project <key>]
Asks the user to remove these conversations, as one ask with one Touch ID, and returns at once. The Assistant asks about any conversation of --project, a Domain Lead about the Accountable Leads, Individual Contributors and Solution Lead seated in its own domain, and an Accountable Lead about the Individual Contributors of its own team. You hear the answer as a message. The user's own terminal removes them at once, with no reason.`;

const Said = z.object({ said: z.string() });

const agent = async (argv: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { project: { type: "string" }, reason: { type: "string" } },
  });
  const [verb, ...targets] = positionals;
  if (verb !== "dismiss" || !targets.some((one) => one.trim())) throw new Refusal(USAGE, 2);
  const { said } = await ServerCall.post({
    address: ServerCall.loopback,
    path: "/api/cli/agent/dismiss",
    body: {
      session: ServerCall.sessionOf(),
      targets,
      ...(values.project ? { project: values.project } : {}),
      ...(values.reason ? { reason: values.reason } : {}),
    },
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
