import { LaneCli } from "~~/server/utils/tasks/cli";
import { keyOf } from "~~/server/utils/sessions/paths";
import { RelayCli } from "~~/server/utils/sessions/relay-cli";
import type { RelayRow } from "~~/shared/types/relay";

export default defineEventHandler(async (event): Promise<{ rows: RelayRow[] }> => {
  const { session } = await readValidatedBody(event, (raw) => LaneCli.Asked.parse(raw));
  return { rows: RelayCli.list(keyOf(session)) };
});
