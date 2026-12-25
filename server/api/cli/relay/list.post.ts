import { LaneCli } from "~~/server/utils/workstream/cli";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { RelayCli } from "~~/server/utils/conversation/reach/relay";
import { route } from "~~/server/utils/route";
import type { RelayRow } from "~~/shared/types/conversation/relay";

export default route({ body: LaneCli.Asked }, ({ body: { session } }): { rows: RelayRow[] } => ({
  rows: RelayCli.list(keyOf(session)),
}));
