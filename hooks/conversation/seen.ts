import type { EngineInterface } from "claude-code";

import { configFolder } from "../config-folder";

export async function markSeen($: EngineInterface): Promise<void> {
  const marker = `${await configFolder($)}/sidecar/conversations/${(await $.session.id()).slice(0, 8)}`;
  if (!(await $.fs.exists(marker))) await $.fs.write(marker, "");
}
