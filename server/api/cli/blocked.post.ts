import z from "zod";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { BlockedAsk } from "~~/server/utils/permission/ask";
import { route } from "~~/server/utils/route";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.Asked.extend({ drop: z.array(z.number().int().min(1)).optional() });

export default route({ body: Body }, async ({ body: { drop, session } }): Promise<{ calls: string[] }> => {
  const key = keyOf(session);
  if (!key) throw createError({ statusCode: 400, statusMessage: "auto mode stops an agent in its own conversation" });
  return { calls: drop ? await BlockedAsk.takeBack({ key, numbers: drop }) : BlockedAsk.list(key) };
});
