import z from "zod";
import { MemoryKind, type Recalled } from "~~/shared/types/conversation/status";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { People } from "~~/server/utils/person/people";
import { route } from "~~/server/utils/route";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.Asked.extend({
  remember: z.object({ text: LaneCli.Words, as: z.enum(MemoryKind), source: LaneCli.Words }).optional(),
  forget: z.object({ n: z.number().int().min(1), reason: LaneCli.Words }).optional(),
});

export default route({ body: Body }, ({ body }): Recalled => {
  const { session, remember, forget } = body;
  const key = keyOf(session);
  if (!key)
    throw createError({ statusCode: 400, statusMessage: "an agent remembers and forgets from its own conversation" });
  if (remember) return People.remember({ key, ...remember });
  return forget ? People.forget({ key, ...forget }) : People.recall(key);
});
