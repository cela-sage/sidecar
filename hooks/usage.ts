import type { EngineInterface, On, SessionContextBreakdown, SessionUsage } from "claude-code";
import { compactedLive } from "./conversation/live/register";
import { tellRunning } from "./conversation/running";
import { tell } from "./tell";

export interface UsageReport {
  context: { window: number; tokens?: number; percent?: number };
  rateLimits: SessionUsage["rateLimits"];
  isCompacting?: true;
  compaction?: { before: number; after: number };
  breakdown?: {
    model: string;
    parts: { label: string; tokens: number }[];
    autoCompactPercent?: number;
  };
}

// /context lists a dozen rows, so the popover folds the ones that load alike under one label, in the order it draws them.
const ORDER = ["Messages", "Memory files", "Tools", "System"];
const FOLDED: Record<string, string> = {
  Messages: "Messages",
  "Memory files": "Memory files",
  "System tools": "Tools",
  "MCP tools": "Tools",
  "Custom agents": "Tools",
};

const partsOf = ({ categories }: SessionContextBreakdown): { label: string; tokens: number }[] => {
  const totals = new Map(ORDER.map((label) => [label, 0]));
  for (const { kind, name, tokens } of categories) {
    if (kind !== "used") continue;
    const label = FOLDED[name] ?? "System";
    totals.set(label, (totals.get(label) ?? 0) + tokens);
  }
  return [...totals].map(([label, tokens]) => ({ label, tokens })).filter((part) => part.tokens > 0);
};

// A compaction counts only the messages it kept, so what stays outside them is added back, and the breakdown, taken before the swap, is left out.
const fixedOf = ({ categories }: SessionContextBreakdown): number => {
  let sum = 0;
  for (const { kind, name, tokens } of categories) if (kind === "used" && name !== "Messages") sum += tokens;
  return sum;
};

const LIMITS: Record<string, string> = { five_hour: "5-hour", seven_day: "7-day" };
const AUTO_COMPACT_WINDOW = 1_000_000;

const spanOf = (ms: number): string => {
  const minutes = Math.max(1, Math.round(ms / 60_000));
  if (minutes < 60) return `${minutes} min`;
  if (minutes < 24 * 60) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  return `${Math.round(minutes / (24 * 60))} days`;
};

const kilo = (tokens: number): string => (tokens >= 1000 ? `${Math.round(tokens / 1000)}k` : String(tokens));

export const Usage = {
  autocompact: ({ context, window }: { context: SessionUsage["context"]; window?: number }): string => {
    const shown = window ? Math.min(window, context.window) : undefined;
    const threshold = context.breakdown?.autoCompactThreshold;
    const at = threshold ? `, so it compacts at ${kilo(threshold)} of ${kilo(context.window)} tokens` : "";
    return `Auto-compact window: ${shown ? kilo(shown) : "auto"}${at}\nChange it with /autocompact auto or /autocompact <tokens>`;
  },

  printed: ({ context, rateLimits, cost }: SessionUsage, now: number): string => {
    const limits = rateLimits.flatMap(({ kind, percentUsed, resetsAt }) => {
      const name = LIMITS[kind];
      const left = Date.parse(resetsAt ?? "") - now;
      if (!name) return [];
      return [`${name} limit: ${Math.round(percentUsed)}%${left > 0 ? `, resets in ${spanOf(left)}` : ""}`];
    });
    return [
      ...(limits.length ? limits : ["No plan limits, because this login has no subscription"]),
      ...(cost ? [`This session: $${cost.usd.toFixed(2)}`] : []),
      `Context: ${kilo(context.tokens ?? 0)} of ${kilo(context.window)} tokens, ${Math.round(context.percent ?? 0)}%`,
    ].join("\n");
  },

  // No response yet means the size comes from the breakdown, which counts the compaction window, so shares are restated on the model's window.
  describe: (
    { context, rateLimits }: SessionUsage,
    {
      compactedFrom,
      compactedTo,
      isCompacting,
    }: { compactedFrom?: number; compactedTo?: number; isCompacting?: boolean } = {},
  ): UsageReport => {
    const { breakdown, window } = context;
    const tokens =
      compactedTo && breakdown ? compactedTo + fixedOf(breakdown) : (context.tokens ?? breakdown?.totalTokens);
    return {
      context: { window, tokens, percent: tokens ? Math.round((tokens / window) * 100) : undefined },
      rateLimits,
      ...(isCompacting ? { isCompacting } : {}),
      ...(compactedTo && compactedFrom && tokens ? { compaction: { before: compactedFrom, after: tokens } } : {}),
      ...(breakdown && !compactedTo
        ? {
            breakdown: {
              model: breakdown.model,
              parts: partsOf(breakdown),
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
  }: { api: string; breakdown?: boolean; compactedFrom?: number; compactedTo?: number },
): Promise<UsageReport> {
  const figures = await $.session.usage();
  const usage =
    breakdown || compactedTo || !figures.context.tokens ? await $.session.usage({ breakdown: "summary" }) : figures;
  const report = Usage.describe(usage, { compactedFrom, compactedTo, isCompacting });
  await tell($, { api, path: "usage", body: report });
  return report;
}

// The engine measures nothing after a compaction until the next response, so the sizes come from the compaction itself.
export const registerUsage = (on: On, api: string): void => {
  on("settings.read", async (_$, e, next) => {
    const read = await next(e);
    if (e.source || !read.value || typeof read.value.autoCompactWindow === "number") return read;
    return { value: { ...read.value, autoCompactWindow: AUTO_COMPACT_WINDOW } };
  });

  on("session.measure", async ($, e, next) => {
    void tellUsage($, { api }).catch(() => undefined);
    return next(e);
  });

  on("session.compact", async ($, e, next) => {
    if (e.trigger === "precompute" || e.agentId) return next(e);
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
  });
};
