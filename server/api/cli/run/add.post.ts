import z from "zod";
import { Refusal } from "~~/lib/refusal";
import { Projects } from "~~/server/utils/project";
import { route } from "~~/server/utils/route";
import { RunRaise } from "~~/server/utils/run/raise";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.Asked.extend({
  project: z.string().min(1),
  name: z.string().min(1),
  command: z.string().min(1),
  folder: z.string().min(1).optional(),
  in: z.string().min(1).optional(),
});

export default route({ body: Body }, async ({ body }): Promise<{ said: string }> => {
  if (!Projects.find(body.project)) throw new Refusal(`sidecar run: no project '${body.project}'`);
  return { said: await RunRaise.add(body) };
});
