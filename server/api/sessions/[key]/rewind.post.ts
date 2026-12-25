import z from "zod";
import { Rewind } from "~~/server/utils/conversation/process/rewind";
import { Param, route } from "~~/server/utils/route";

const Body = z.object({ id: z.string().min(1) });

export default route({ key: Param, body: Body }, async ({ key, body: { id } }): Promise<{ key: string }> => {
  await Rewind.rewind({ key, id });
  return { key };
});
