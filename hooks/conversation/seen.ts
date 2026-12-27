import type { EngineInterface } from "claude-code";

import { isAgent } from "../agent";
import { configFolder } from "../config-folder";

export async function markSeen($: EngineInterface, api: string): Promise<void> {
  if (!(await isAgent($, api))) return;
  const marker = `${await configFolder($)}/sidecar/conversations/${(await $.session.id()).slice(0, 8)}`;
  if (!(await $.fs.exists(marker))) await $.fs.write(marker, "");
}
