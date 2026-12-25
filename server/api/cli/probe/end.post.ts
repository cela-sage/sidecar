import z from "zod";
import { Probes, type ProbeEnded } from "~~/server/utils/conversation/process/probe";
import { route } from "~~/server/utils/route";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.Asked.extend({ dir: z.string().min(1) });

export default route({ body: Body }, ({ body: { dir } }): Promise<ProbeEnded> => Probes.end(dir));
