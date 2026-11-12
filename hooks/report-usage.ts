import type { EngineInterface, Register } from "claude-code";

import { tellRunning } from "./running";
import { tell } from "./tell";
import { Usage } from "./usage";
import type { UsageReport } from "./usage";

type On = Parameters<Register>[0];

let isCompacting = false;

export async function tellUsage(
  $: EngineInterface,
  api: string,
  {
    breakdown = false,
    compactedFrom,
    compactedTo,
  }: { breakdown?: boolean; compactedFrom?: number; compactedTo?: number } = {},
): Promise<UsageReport> {
  const figures = await $.session.usage();
  const usage =
    breakdown || compactedTo || !figures.context.tokens ? await $.session.usage({ breakdown: "summary" }) : figures;
  const report = Usage.describe(usage, { compactedFrom, compactedTo, isCompacting });
  await tell($, api, "usage", report);
  return report;
}

// The engine measures nothing after a compaction until the next response, so the sizes come from the compaction itself.
export const registerUsage = (on: On, api: string): void => {
  on("session.measure", async ($, e, next) => {
    void tellUsage($, api).catch(() => undefined);
    return next(e);
  });

  on("session.compact", async ($, e, next) => {
    if (e.trigger === "precompute" || e.agentId) return next(e);
    isCompacting = true;
    void tellRunning($, api, { compact: true }).catch(() => undefined);
    const begun = await tellUsage($, api).catch(() => undefined);
    let compacted: Awaited<ReturnType<typeof next>> | undefined;
    try {
      compacted = await next(e);
      return compacted;
    } finally {
      isCompacting = false;
      void tellRunning($, api, { compact: false }).catch(() => undefined);
      const compactedTo = compacted?.messages ? compacted.tokensAfter : undefined;
      await tellUsage($, api, { compactedFrom: begun?.context.tokens, compactedTo }).catch(() => undefined);
    }
  });
};
