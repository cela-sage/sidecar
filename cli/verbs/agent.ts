import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../lib/sidecar/refusal.ts";
import { AgentAct } from "../../shared/types/session.ts";
import { ServerCall } from "../client.ts";

const USAGE = `usage: sidecar agent dismiss <@name|key>... --reason "<why>" [--project <key>]
       sidecar agent offline|stop|resume|restart|respawn <@name|key> [--project <key>]
Dismiss asks the user to remove these conversations, as one ask with one Touch ID, and returns at once. The Assistant asks about any conversation of --project, a Domain Lead about the Accountable Leads, Individual Contributors and Solution Lead seated in its own domain, and an Accountable Lead about the Individual Contributors of its own team. You hear the answer as a message. The user's own terminal removes them at once, with no reason.
Offline, stop, resume, restart and respawn do what that button of the page does, once the user approves it on a Touch ID prompt that names you, the act and the conversation. It waits for the answer and says it. After a no, the same ask from you is refused for 5 minutes with no prompt.`;

const Said = z.object({ said: z.string() });
const Act = z.enum(AgentAct);

const agent = async (argv: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: { project: { type: "string" }, reason: { type: "string" } },
  });
  const [verb, ...targets] = positionals;
  const act = Act.safeParse(verb);
  const isControl = act.success && targets.length === 1 && !!targets[0]?.trim();
  const isDismiss = verb === "dismiss" && targets.some((one) => one.trim());
  if (!isControl && !isDismiss) throw new Refusal(USAGE, 2);
  const asked = { session: ServerCall.sessionOf(), ...(values.project ? { project: values.project } : {}) };
  const { said } = await ServerCall.post({
    address: ServerCall.loopback,
    path: isControl ? "/api/cli/agent/control" : "/api/cli/agent/dismiss",
    body: isControl
      ? { ...asked, act: act.data, target: targets[0] }
      : { ...asked, targets, ...(values.reason ? { reason: values.reason } : {}) },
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
