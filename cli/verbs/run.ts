import { parseArgs } from "node:util";
import z from "zod";
import { Refusal } from "../../lib/sidecar/refusal.ts";
import type { RunGroup } from "../../shared/types/runs.ts";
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
const Said = z.object({ said: z.string() });

export interface RunAskOptions<T> {
  verb: string;
  body: object;
  reply: z.ZodType<T>;
}

const ask = <T>({ verb, body, reply }: RunAskOptions<T>): Promise<T> =>
  ServerCall.post({ address: ServerCall.loopback, path: `/api/cli/run/${verb}`, body, reply, isOnce: verb !== "list" });

const list = async (project: string): Promise<number> => {
  const { groups } = await ask({ verb: "list", body: { project }, reply: Groups });
  for (const group of groups) {
    console.log(group.repo ? `${group.repo} · ${group.source}` : group.source);
    for (const one of group.configs) console.log(`  ${one.name.padEnd(24)} ${one.shown}`);
  }
  return 0;
};

const configs = async (args: string[]): Promise<number> => {
  const { positionals, values } = parseArgs({
    args,
    allowPositionals: true,
    options: { folder: { type: "string" }, in: { type: "string" } },
  });
  const [project, verb, name, command] = positionals;
  if (!project) return (console.log(RUN_USAGE), 0);
  if (!verb) return list(project);
  if (verb === "add" && name && command) {
    const { said } = await ask({
      verb: "add",
      body: {
        session: ServerCall.sessionOf(),
        project,
        name,
        command,
        ...(values.folder ? { folder: values.folder } : {}),
        ...(values.in ? { in: values.in } : {}),
      },
      reply: Said,
    });
    console.log(said);
    return 0;
  }
  if (verb === "remove" && name) {
    await ask({ verb: "remove", body: { project, name }, reply: z.unknown() });
    console.log(`removed ${name} from ${project}`);
    return 0;
  }
  console.error(RUN_USAGE);
  return 2;
};

const run = (args: string[]): Promise<number> =>
  configs(args).catch((error: unknown) => {
    if (!(error instanceof Refusal)) throw error;
    console.error(error.message);
    return error.code;
  });

export const RunCommand = { run };
