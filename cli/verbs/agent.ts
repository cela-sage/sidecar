import z from "zod";
import { Refusal } from "../../lib/refusal.ts";
import { AgentAct } from "../../shared/types/conversation/status.ts";
import { filled } from "../../shared/utils/filled.ts";
import { Args } from "../args.ts";
import { ServerCall } from "../client.ts";

const USAGE = `usage: sidecar agent dismiss <@name|key>... --reason "<why>" [--project <key>]
       sidecar agent offline|stop|resume|restart <@name|key> [--reason "<why>"] [--project <key>]
       sidecar agent respawn <@name|key> --reason "<why>" [--model <m>] [--effort <e>] [--project <key>]
       sidecar agent tier <@name|key> [--model <m>] [--effort <e>] [--reason "<why>"] [--project <key>]
       sidecar agent clean <@name|key>... [--reason "<why>"] [--project <key>]
       sidecar agent wrap [<@name|key>...] [--resume] [--project <key>]
Dismiss asks the user to remove these conversations, all on one Touch ID. Touch ID opens on their Mac right away, naming you, what goes and your reason, and the command waits up to a minute for the answer and says it. When they miss it, it waits for them as a notification with Try again and Dismiss, the command says so, and you hear the answer as a message. Unless they just asked for it, ask them in words first. After a no, the same ask from you is refused for 5 minutes with no prompt, or until they write to you. A Project Lead asks about any conversation of its own project, a Domain Lead about the Accountable Leads and Individual Contributors seated in its own domain, and an Accountable Lead about the Individual Contributors of its own team. The user's own terminal removes them at once, with no reason.
Offline, stop, resume, restart and respawn do what that button of the page does, once the user approves it on a Touch ID prompt that names you, the act, the conversation and your reason. It waits for the answer and says it. After a no, the same ask about that conversation from you is refused for 5 minutes with no prompt, or until they write to you.
Respawn gives a member a fresh context and keeps its seat, name and channels, on --model and --effort when given, over what it started on. Only a Domain Lead asks it, and only about an Individual Contributor seated in its own domain that is not working on a turn. The user's own terminal respawns at once, with no reason.
Tier changes the model, the effort or both that an online conversation runs on, in place, so it keeps its context and takes them from its next turn. A Project Lead asks it on the same Touch ID prompt. An Accountable Lead turns the effort of an Individual Contributor of its own team, and a Domain Lead of its own domain, to low, medium or high with no prompt: it holds from its next turn until its report is confirmed, and a level the user picked for that conversation stays.
Clean deletes what sleeping agents left in their scratch folders, once the user approves it on one Touch ID prompt, and has their worktrees removed. The agents, their chats and any folder with work saved nowhere else stay. Only a Project Lead asks it, about its own project. The user's own terminal cleans at once.
Wrap asks agents at work to finish the step they are on and save it, and Sidecar puts each to sleep once done. With nobody named it asks everyone at work, or everyone at work in --project. With --resume Sidecar wakes them when the plan's limit starts again, and without it they sleep until someone writes to them. Only Chief of Staff asks it, about anyone, and a Project Lead, about its own project, when the user wants it.`;

const Act = z.enum(AgentAct);

const run = async (argv: string[]): Promise<number> => {
  const { positionals, values } = Args.read(argv, {
    text: ["effort", "model", "project", "reason"],
    switches: ["resume"],
  });
  const [verb, ...targets] = positionals;
  const { resume: isResumed, project, ...tier } = values;
  if (verb === "wrap" && !Object.keys(tier).length)
    return ServerCall.say("agent/wrap", { targets, ...filled({ isResumed, project }) });
  const act = Act.safeParse(verb);
  const isTiered = !!values.model || !!values.effort;
  const takesTier = verb === "respawn" || verb === "tier";
  const isControl = act.success && targets.length === 1 && !!targets[0]?.trim() && (!isTiered || takesTier);
  const isListed = (verb === "dismiss" || verb === "clean") && targets.some((one) => one.trim()) && !isTiered;
  if (isResumed || (!isControl && !isListed)) throw new Refusal(USAGE, 2);
  const asked = isControl ? { act: act.data, target: targets[0] } : { targets };
  return ServerCall.say(`agent/${isControl ? "control" : verb}`, { ...filled(values), ...asked });
};

export const AgentCommand = { run };
