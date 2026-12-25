import z from "zod";
import { route } from "~~/server/utils/route";
import type { LaneFiled } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.OnTask.extend({
  description: z.string(),
});

export default route({ body: Body }, ({ body }): Promise<LaneFiled> => LaneCli.describe(body));
