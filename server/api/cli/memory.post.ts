import z from "zod";
import { MemoryKind, type Recalled } from "~~/shared/types/conversation/status";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { People } from "~~/server/utils/person/people";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Body = LaneCli.Asked.extend({
  remember: z.object({ text: LaneCli.Words, as: z.enum(MemoryKind), source: LaneCli.Words }).optional(),
  forget: z.object({ n: z.number().int().min(1), reason: LaneCli.Words }).optional(),
});

export default defineEventHandler(async (event): Promise<Recalled> => {
  const { session, remember, forget } = await readValidatedBody(event, (raw) => Body.parse(raw));
  const key = keyOf(session);
  if (!key)
    throw createError({ statusCode: 400, statusMessage: "an agent remembers and forgets from its own conversation" });
  const recalled = async (): Promise<Recalled> => {
    if (remember) return People.remember({ key, ...remember });
    return forget ? People.forget({ key, ...forget }) : People.recall(key);
  };
  return await recalled().catch(TaskRoute.refused);
});
