import type { EngineInterface, On, SessionContextBreakdown, SessionUsage } from "claude-code";
import { tellBroken } from "./broken";
import type { ContextPart } from "../shared/types/usage";
import { ContextParts } from "./context";
import { heldRule, holdRule } from "./compaction-rule";
import { compactedLive } from "./conversation/live/register";
import { tellRunning } from "./conversation/running";
import { ask } from "./tell";

export interface UsageReport {
  context: { window: number; tokens?: number; percent?: number };
  rateLimits: SessionUsage["rateLimits"];
  isCompacting?: true;
  compaction?: { before: number; after: number; summary: number };
  breakdown?: {
    model: string;
    parts: ContextPart[];
    autoCompactPercent?: number;
  };
}

// A compaction counts only the messages it kept, so what stays outside them is added back, and the breakdown, taken before the swap, is left out.
const fixedOf = ({ categories }: SessionContextBreakdown): number => {
  let sum = 0;
  for (const { kind, name, tokens } of categories) if (kind === "used" && name !== "Messages") sum += tokens;
  return sum;
};

const AUTO_COMPACT_WINDOW = 1_000_000;

const kilo = (tokens: number): string => (tokens >= 1000 ? `${Math.round(tokens / 1000)}k` : String(tokens));

export const Usage = {
  autocompact: ({
    context,
    line,
    window,
  }: {
    context: SessionUsage["context"];
    line?: number;
    window?: number;
  }): string => {
    const shown = window ? Math.min(window, context.window) : undefined;
    const threshold = context.breakdown?.autoCompactThreshold;
    if (line && threshold === line)
      return `It compacts at ${kilo(line)} of ${kilo(context.window)} tokens, the line of its seat`;
    const at = threshold ? `, so it compacts at ${kilo(threshold)} of ${kilo(context.window)} tokens` : "";
    return `Auto-compact window: ${shown ? kilo(shown) : "auto"}${at}\nChange it with /autocompact auto or /autocompact <tokens>`;
  },

  // No response yet means the size comes from the breakdown, which counts the compaction window, so shares are restated on the model's window.
  describe: (
    { context, rateLimits }: SessionUsage,
    {
      compactedFrom,
      compactedTo,
      isCompacting,
      summary,
    }: { compactedFrom?: number; compactedTo?: number; isCompacting?: boolean; summary?: number } = {},
  ): UsageReport => {
    const { breakdown, window } = context;
    const tokens =
      compactedTo && breakdown ? compactedTo + fixedOf(breakdown) : (context.tokens ?? breakdown?.totalTokens);
    return {
      context: { window, tokens, percent: tokens ? Math.round((tokens / window) * 100) : undefined },
      rateLimits,
      ...(isCompacting ? { isCompacting } : {}),
      ...(compactedTo && compactedFrom && tokens
        ? { compaction: { before: compactedFrom, after: tokens, summary: compactedTo } }
        : {}),
      ...(breakdown && !compactedTo
        ? {
            breakdown: {
              model: breakdown.model,
              parts: ContextParts.of(breakdown, summary),
              ...(breakdown.autoCompactThreshold
                ? { autoCompactPercent: Math.round((breakdown.autoCompactThreshold / window) * 100) }
                : {}),
            },
          }
        : {}),
    };
  },
};

let isCompacting = false;

export async function tellUsage(
  $: EngineInterface,
  {
    api,
    breakdown = false,
    compactedFrom,
    compactedTo,
    summary,
  }: { api: string; breakdown?: boolean; compactedFrom?: number; compactedTo?: number; summary?: number },
): Promise<UsageReport> {
  const figures = await $.session.usage();
  const usage =
    breakdown || compactedTo || !figures.context.tokens ? await $.session.usage({ breakdown: "summary" }) : figures;
  const report = Usage.describe(usage, { compactedFrom, compactedTo, isCompacting, summary });
  const reply = await ask($, { api, path: "usage", body: report });
  if (reply) await holdRule($, JSON.parse(reply));
  return report;
}

// The engine measures nothing after a compaction until the next response, so the sizes come from the compaction itself.
export const registerUsage = (on: On, api: string): void => {
  on("settings.read", async (_$, e, next) => {
    const read = await next(e);
    if (e.source || !read.value || typeof read.value.autoCompactWindow === "number") return read;
    return { value: { ...read.value, autoCompactWindow: AUTO_COMPACT_WINDOW } };
  }).catch(($, _e, next) => tellBroken($, { api, hook: "settings.read", next }));

  on("session.measure", async ($, e, next) => {
    void tellUsage($, { api }).catch(() => undefined);
    return next(e);
  }).catch(($, _e, next) => tellBroken($, { api, hook: "session.measure", next }));

  on("session.compact", async ($, asked, next) => {
    if (asked.agentId) return next(asked);
    const e = { ...asked, instructions: asked.instructions || heldRule().focus };
    if (e.trigger === "precompute") return next(e);
    isCompacting = true;
    void tellRunning($, { api, compact: true }).catch(() => undefined);
    const begun = await tellUsage($, { api }).catch(() => undefined);
    let compacted: Awaited<ReturnType<typeof next>> | undefined;
    try {
      compacted = await next(e);
      if (compacted.messages) compactedLive({ before: compacted.tokensBefore ?? 0, after: compacted.tokensAfter ?? 0 });
      return compacted;
    } finally {
      isCompacting = false;
      void tellRunning($, { api, compact: false }).catch(() => undefined);
      const compactedTo = compacted?.messages ? compacted.tokensAfter : undefined;
      await tellUsage($, { api, compactedFrom: begun?.context.tokens, compactedTo }).catch(() => undefined);
    }
  }).catch(($, _e, next) => tellBroken($, { api, hook: "session.compact", next }));
};
