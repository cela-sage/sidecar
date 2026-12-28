import z from "zod";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { route } from "~~/server/utils/route";
import { Waits } from "~~/server/utils/wait";
import { LaneCli } from "~~/server/utils/workstream/cli";

const Body = LaneCli.Asked.extend({ id: z.string().trim().min(1) });

export default route({ body: Body }, ({ body: { id, session } }): { said: string } => ({
  said: `Stopped waiting for ${Waits.stop(keyOf(session), id)}.`,
}));
