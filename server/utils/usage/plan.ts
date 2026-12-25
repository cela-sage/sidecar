import z from "zod";
import { Documents } from "../../db/documents.ts";
import type { RateLimit } from "../../../shared/types/usage.ts";
import { RateLimits } from "../../../shared/utils/rate-limits.ts";
import { Control } from "../claude/control.ts";

const KIND = "plan";
const KEY = "account";
const FRESH_MS = 5 * 60_000;
const TICK_MS = 60_000;

type Hear = (rateLimits: RateLimit[]) => void;

// external contract: null stands for what Claude Code does not know
const Window = z
  .object({
    utilization: z.number().nullish(),
    utilization_precise: z.number().nullish(),
    resets_at: z.string().nullish(),
  })
  .nullish();

const Answer = z.object({
  rate_limits: z.object({ five_hour: Window, seven_day: Window, limits: z.array(z.unknown()).nullish() }).nullish(),
});
type Answer = z.infer<typeof Answer>;

const watchers = new Set<Hear>();
let askedAt = 0;
let ticking: NodeJS.Timeout | undefined;

// A read the account refused is answered with figures up to a day old, and those come without the account's own rows in `limits`.
const limitsOf = ({ rate_limits: plan }: Answer): RateLimit[] =>
  !plan?.limits
    ? []
    : (["five_hour", "seven_day"] as const).flatMap((kind) => {
        const { utilization, utilization_precise: precise = utilization, resets_at: resetsAt } = plan[kind] ?? {};
        return typeof precise === "number" && resetsAt ? [{ kind, percentUsed: precise, resetsAt }] : [];
      });

const limits = (): RateLimit[] => Documents.get({ kind: KIND, key: KEY, schema: RateLimits }) ?? [];

const tell = (rateLimits: RateLimit[]): void => {
  if (!rateLimits.length) return;
  Documents.put({ kind: KIND, key: KEY, value: rateLimits });
  for (const hear of watchers) hear(rateLimits);
};

const ask = async (): Promise<void> => {
  const request = { subtype: "get_usage", skip_behaviors: true };
  tell(limitsOf(await Control.ask({ request, shape: Answer })));
};

// Another computer uses the same account, so what nothing here has moved for a while is read again.
const refresh = (): void => {
  if (Date.now() - Math.max(askedAt, Documents.at(KIND, KEY) ?? 0) < FRESH_MS) return;
  askedAt = Date.now();
  void ask().catch((error: unknown) => console.error("[usage] could not read the plan's limits", error));
};

/** Tells the limits now and as they move, and keeps them fresh until the last one watching leaves. */
const watch = (hear: Hear): (() => void) => {
  watchers.add(hear);
  hear(limits());
  refresh();
  ticking ??= setInterval(refresh, TICK_MS);
  return () => {
    watchers.delete(hear);
    if (watchers.size) return;
    clearInterval(ticking);
    ticking = undefined;
  };
};

export const Plan = { tell, watch };
