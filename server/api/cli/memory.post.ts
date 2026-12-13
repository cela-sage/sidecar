import z from "zod";
import { MemoryKind, type Recalled } from "~~/shared/types/session";
import { keyOf } from "~~/server/utils/sessions/paths";
import { People } from "~~/server/utils/sessions/people";
import { LaneCli } from "~~/server/utils/tasks/cli";
import { TaskRoute } from "~~/server/utils/tasks/route";

const Words = z
  .string()
  .transform((text) => text.replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1));

const Body = LaneCli.Asked.extend({
  remember: z.object({ text: Words, as: z.enum(MemoryKind), source: Words }).optional(),
  forget: z.object({ n: z.number().int().min(1), reason: Words }).optional(),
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
