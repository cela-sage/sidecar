import type { EngineInterface } from "claude-code";

import { tell } from "../tell";

interface Running {
  turn?: boolean;
  compact?: boolean;
}

export async function tellRunning($: EngineInterface, { api, ...change }: { api: string } & Running): Promise<void> {
  await tell($, { api, path: "running", body: { ...change, at: await $.clock.now() } });
}
