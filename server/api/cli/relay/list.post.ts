import { LaneCli } from "~~/server/utils/workstream/cli";
import { keyOf } from "~~/server/utils/conversation/list/paths";
import { RelayCli } from "~~/server/utils/conversation/reach/relay";
import type { RelayRow } from "~~/shared/types/conversation/relay";

export default defineEventHandler(async (event): Promise<{ rows: RelayRow[] }> => {
  const { session } = await readValidatedBody(event, (raw) => LaneCli.Asked.parse(raw));
  return { rows: RelayCli.list(keyOf(session)) };
});
