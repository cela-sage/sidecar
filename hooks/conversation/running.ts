import type { EngineInterface } from "claude-code";

import { tell } from "../tell";

interface Running {
  turn?: boolean;
  compact?: boolean;
}

export async function tellRunning($: EngineInterface, api: string, change: Running): Promise<void> {
  await tell($, api, "running", { ...change, at: await $.clock.now() });
}
