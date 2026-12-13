import z from "zod";
import { Profile, type ProfileRead } from "~~/server/utils/sessions/profile";
import { LaneCli } from "~~/server/utils/tasks/cli";
import { ProfileRaise } from "~~/server/utils/tasks/profile-raise";
import { TaskRoute } from "~~/server/utils/tasks/route";

const Words = z
  .string()
  .transform((text) => text.replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1));

const Body = LaneCli.Asked.extend({
  propose: z.object({ text: Words, source: Words, in: z.string().optional() }).optional(),
});

export default defineEventHandler(async (event): Promise<ProfileRead & { said?: string }> => {
  const { session, propose } = await readValidatedBody(event, (raw) => Body.parse(raw));
  if (!propose) return Profile.read();
  const said = await ProfileRaise.propose({ session, ...propose }).catch(TaskRoute.refused);
  return { ...Profile.read(), said };
});
