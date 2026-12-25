import z from "zod";
import { route } from "~~/server/utils/route";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.Asked.extend({
  name: z.string(),
  project: z.string().min(1),
  note: z.string().optional(),
  scope: z.string().transform((text) => ({ text })),
});

export default route({ body: Body }, ({ body }): Promise<{ slug: string }> => LaneCli.openDomain(body));
