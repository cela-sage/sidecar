import z from "zod";
import { Profile, type ProfileRead } from "~~/server/utils/person/profile";
import { route } from "~~/server/utils/route";
import { LaneCli } from "~~/server/utils/workstream/cli";
import { ProfileRaise } from "~~/server/utils/tasks/profile-raise";

const Body = LaneCli.Asked.extend({
  propose: z.object({ text: LaneCli.Words, source: LaneCli.Words, in: z.string().optional() }).optional(),
  drop: z.object({ n: z.number().int().min(1), reason: LaneCli.Words }).optional(),
});

export default route({ body: Body }, async ({ body }): Promise<ProfileRead & { said?: string }> => {
  const { session, propose, drop } = body;
  if (drop) return ProfileRaise.drop({ session, ...drop });
  if (!propose) return Profile.read();
  const said = await ProfileRaise.propose({ session, ...propose });
  return { ...Profile.read(), said };
});
