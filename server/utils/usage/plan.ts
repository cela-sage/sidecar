import z from "zod";
import { Documents } from "../../db/documents.ts";
import type { RateLimit } from "../../../shared/types/usage.ts";
import { Control } from "../claude/control.ts";

const KIND = "plan";
const KEY = "account";
const FRESH_MS = 5 * 60_000;

const Limits = z.array(
  z.object({ kind: z.string().min(1), percentUsed: z.number().min(0), resetsAt: z.string().optional() }),
) satisfies z.ZodType<RateLimit[]>;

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

let askedAt = 0;
let asking: Promise<void> | undefined;

// A read the account refused is answered with figures up to a day old, and those come without the account's own rows in `limits`.
const limitsOf = ({ rate_limits: plan }: Answer): RateLimit[] =>
  !plan?.limits
    ? []
    : (["five_hour", "seven_day"] as const).flatMap((kind) => {
        const { utilization, utilization_precise: precise = utilization, resets_at: resetsAt } = plan[kind] ?? {};
        return typeof precise === "number" && resetsAt ? [{ kind, percentUsed: precise, resetsAt }] : [];
      });

const limits = (): RateLimit[] => Documents.get({ kind: KIND, key: KEY, schema: Limits }) ?? [];

const tell = (rateLimits: RateLimit[]): void => {
  if (rateLimits.length) Documents.put({ kind: KIND, key: KEY, value: rateLimits });
};

const ask = async (): Promise<void> => {
  const request = { subtype: "get_usage", skip_behaviors: true };
  tell(limitsOf(await Control.ask({ request, shape: Answer })));
};

/** The limits, read again when nothing has moved them for a while, since another computer uses the same account. */
const fresh = async (): Promise<RateLimit[]> => {
  if (Date.now() - Math.max(askedAt, Documents.at(KIND, KEY) ?? 0) >= FRESH_MS) {
    askedAt = Date.now();
    asking = ask().catch((error: unknown) => console.error("[usage] could not read the plan's limits", error));
  }
  await asking;
  return limits();
};

export const Plan = { fresh, limits, Limits, tell };
