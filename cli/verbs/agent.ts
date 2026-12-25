import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../lib/refusal.ts";
import { AgentAct } from "../../shared/types/conversation/status.ts";
import { ServerCall } from "../client.ts";

const USAGE = `usage: sidecar agent dismiss <@name|key>... --reason "<why>" [--project <key>]
       sidecar agent offline|stop|resume|restart <@name|key> [--reason "<why>"] [--project <key>]
       sidecar agent respawn <@name|key> --reason "<why>" [--model <m>] [--effort <e>] [--project <key>]
       sidecar agent tier <@name|key> [--model <m>] [--effort <e>] [--reason "<why>"] [--project <key>]
       sidecar agent clean <@name|key>... [--reason "<why>"] [--project <key>]
Dismiss asks the user to remove these conversations, as one ask with one Touch ID, and returns at once. A Chief of Staff asks about any conversation of its own project, a Domain Lead about the Accountable Leads, Individual Contributors and Solution Lead seated in its own domain, and an Accountable Lead about the Individual Contributors of its own team. You hear the answer as a message. The user's own terminal removes them at once, with no reason.
Offline, stop, resume, restart and respawn do what that button of the page does, once the user approves it on a Touch ID prompt that names you, the act, the conversation and your reason. It waits for the answer and says it. After a no, the same ask about that conversation from you is refused for 5 minutes with no prompt.
Respawn gives a member a fresh context and keeps its seat, name, channels and board, on --model and --effort when given, over what it started on. Only a Domain Lead asks it, and only about an Individual Contributor seated in its own domain that is not working on a turn. The user's own terminal respawns at once, with no reason.
Tier changes the model, the effort or both that an online conversation runs on, in place, so it keeps its context and takes them from its next turn. A Chief of Staff asks it on the same Touch ID prompt. An Accountable Lead turns the effort of an Individual Contributor of its own team, and a Domain Lead of its own domain, to low, medium or high with no prompt: it holds from its next turn until the task is ticked, and a level the user picked for that conversation stays.
Clean deletes what sleeping agents left in their scratch folders, once the user approves it on one Touch ID prompt, and has their worktrees removed. The agents, their chats and any folder with work saved nowhere else stay. Only a Chief of Staff asks it, about its own project. The user's own terminal cleans at once.`;

const Said = z.object({ said: z.string() });
const Act = z.enum(AgentAct);

const agent = async (argv: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      project: { type: "string" },
      reason: { type: "string" },
      model: { type: "string" },
      effort: { type: "string" },
    },
  });
  const [verb, ...targets] = positionals;
  const act = Act.safeParse(verb);
  const isTiered = !!values.model || !!values.effort;
  const takesTier = verb === "respawn" || verb === "tier";
  const isControl = act.success && targets.length === 1 && !!targets[0]?.trim() && (!isTiered || takesTier);
  const isListed = (verb === "dismiss" || verb === "clean") && targets.some((one) => one.trim()) && !isTiered;
  if (!isControl && !isListed) throw new Refusal(USAGE, 2);
  const asked = {
    session: ServerCall.sessionOf(),
    ...(values.project ? { project: values.project } : {}),
    ...(values.reason ? { reason: values.reason } : {}),
  };
  const { said } = await ServerCall.post({
    address: ServerCall.loopback,
    path: `/api/cli/agent/${isControl ? "control" : verb}`,
    body: isControl
      ? {
          ...asked,
          act: act.data,
          target: targets[0],
          ...(values.model ? { model: values.model } : {}),
          ...(values.effort ? { effort: values.effort } : {}),
        }
      : { ...asked, targets },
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
