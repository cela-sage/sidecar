import { keyOf } from "~~/server/utils/conversation/list/paths";
import { RelayCli } from "~~/server/utils/conversation/reach/relay";
import { route } from "~~/server/utils/route";
import { RelaySaid } from "~~/server/utils/tool/relay";
import { LaneCli } from "~~/server/utils/workstream/cli";

export default route({ body: LaneCli.Asked }, ({ body: { session } }): { said: string } => ({
  said: RelaySaid.listed(RelayCli.list(keyOf(session))),
}));
