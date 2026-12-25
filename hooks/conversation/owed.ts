import type { EngineInterface } from "claude-code";

import type { OwedWords } from "../../shared/types/conversation/sent";
import { tell } from "../tell";

/** Something the user wrote reached this turn, and Sidecar says as it ends whether they still wait to hear back. */
export async function owe(
  $: EngineInterface,
  { api, ...said }: Omit<OwedWords, "at"> & { api: string },
): Promise<void> {
  await tell($, { api, path: "owed", body: { at: await $.clock.now(), ...said } });
}
