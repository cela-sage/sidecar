import { keyOf } from "~~/server/utils/conversation/list/paths";
import { route } from "~~/server/utils/route";
import { Waits } from "~~/server/utils/wait";
import { LaneCli } from "~~/server/utils/workstream/cli";

export default route({ body: LaneCli.Asked }, ({ body: { session } }): { said: string } => ({
  said: Waits.listed(keyOf(session)).join("\n") || "nothing waits",
}));
