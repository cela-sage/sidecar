import z from "zod";
import type { RunGroup } from "../../shared/types/run.ts";
import { filled } from "../../shared/utils/filled.ts";
import { Args } from "../args.ts";
import { ServerCall } from "../client.ts";

const RUN_USAGE = `usage: sidecar run <project> [add|remove ...]
  (no verb)                          list the project's run configurations, by repo and source
  add "<name>" "<command>" [--folder <dir>] [--in <slug>]
                                     add one to the project's own, run in --folder, relative to the
                                     project's folder, or in the project's folder itself; an agent's
                                     add asks the user yes or no in its channel, or --in that one, and
                                     lands on their ✅, and the user's own terminal adds at once
  remove "<name>"                    remove one of the project's own`;

const Groups = z.object({ groups: z.custom<RunGroup[]>() });

const list = async (project: string): Promise<number> => {
  const { groups } = await ServerCall.ask({ path: "run/list", body: { project }, reply: Groups });
  for (const group of groups) {
    console.log(group.repo ? `${group.repo} · ${group.source}` : group.source);
    for (const one of group.configs) console.log(`  ${one.name.padEnd(24)} ${one.shown}`);
  }
  return 0;
};

const run = async (args: string[]): Promise<number> => {
  const { positionals, values } = Args.read(args, { text: ["folder", "in"] });
  const [project, verb, name, command] = positionals;
  if (!project) return (console.log(RUN_USAGE), 0);
  if (!verb) return list(project);
  if (verb === "add" && name && command)
    return ServerCall.say("run/add", { project, name, command, ...filled(values) });
  if (verb === "remove" && name) {
    await ServerCall.ask({ path: "run/remove", body: { project, name }, reply: z.unknown(), isOnce: true });
    console.log(`removed ${name} from ${project}`);
    return 0;
  }
  console.error(RUN_USAGE);
  return 2;
};

export const RunCommand = { run };
