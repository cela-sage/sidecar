import type { EngineInterface } from "claude-code";

import type { OwedWords } from "../../shared/types/conversation/sent";
import { tell } from "../tell";
import { awaitPlan } from "./plan";

export async function owe(
  $: EngineInterface,
  { api, ...said }: Omit<OwedWords, "at"> & { api: string },
): Promise<void> {
  const at = await $.clock.now();
  if (!said.isNote) awaitPlan(at);
  await tell($, { api, path: "owed", body: { at, ...said } });
}
