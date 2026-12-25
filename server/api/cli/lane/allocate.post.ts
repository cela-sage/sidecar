import z from "zod";
import { route, SessionKey } from "~~/server/utils/route";
import type { LaneFiled } from "~~/shared/types/workstream/lane";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.OnTask.extend({
  key: SessionKey,
  tokens: z.number().int().positive(),
});

export default route({ body: Body }, ({ body }): Promise<LaneFiled> => LaneCli.allocate(body));
