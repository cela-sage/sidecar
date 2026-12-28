import z from "zod";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { route } from "~~/server/utils/route";
import { Waits } from "~~/server/utils/wait";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.Asked.extend({ command: z.string().trim().min(1) });

export default route({ body: Body }, async ({ body: { command, session } }): Promise<{ said: string }> => {
  const { id } = await Waits.run({ command, key: keyOf(session) });
  return { said: `Runs as ${id}. Its output comes to you here once it ends, even asleep, so go on or end your turn.` };
});
