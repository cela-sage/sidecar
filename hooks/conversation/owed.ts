import type { EngineInterface } from "claude-code";

import type { OwedWords } from "../../shared/types/conversation/sent";
import { tell } from "../tell";

export async function owe(
  $: EngineInterface,
  { api, ...said }: Omit<OwedWords, "at"> & { api: string },
): Promise<void> {
  await tell($, { api, path: "owed", body: { at: await $.clock.now(), ...said } });
}
