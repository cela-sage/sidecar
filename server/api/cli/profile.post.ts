import z from "zod";
import { Profile, type ProfileRead } from "~~/server/utils/person/profile";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { ProfileRaise } from "~~/server/utils/tasks/profile-raise";
import { TaskRoute } from "~~/server/utils/workstream/route";

const Words = z
  .string()
  .transform((text) => text.replace(/\s+/g, " ").trim())
  .pipe(z.string().min(1));

const Body = LaneCli.Asked.extend({
  propose: z.object({ text: Words, source: Words, in: z.string().optional() }).optional(),
  drop: z.object({ n: z.number().int().min(1), reason: Words }).optional(),
});

type Body = z.infer<typeof Body>;

const answer = async ({ session, propose, drop }: Body): Promise<ProfileRead & { said?: string }> => {
  if (drop) return ProfileRaise.drop({ session, ...drop });
  if (!propose) return Profile.read();
  const said = await ProfileRaise.propose({ session, ...propose });
  return { ...Profile.read(), said };
};

export default defineEventHandler(async (event): Promise<ProfileRead & { said?: string }> => {
  const body = await readValidatedBody(event, (raw) => Body.parse(raw));
  return await answer(body).catch(TaskRoute.refused);
});
