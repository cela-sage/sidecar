import { minBy } from "es-toolkit";
import type { MeasuredCompaction } from "~~/shared/types/usage";
import { When } from "../../shared/utils/when.ts";
import { Count } from "../../shared/utils/count.ts";

const MINUTE = 60_000;
// The mod's record and the transcript's summary row are written within moments of each other.
const MEASURED_WITHIN_MS = MINUTE;

export interface UsageCompactedOptions {
  compaction: { at: number; sizes?: { before: number; after: number }; text: string };
  measured?: MeasuredCompaction[];
}

const compacted = ({ compaction: { at, sizes, text }, measured = [] }: UsageCompactedOptions): string => {
  const awayFrom = (one: MeasuredCompaction): number => Math.abs(one.at - at);
  const nearest = minBy(measured, awayFrom);
  const shown = nearest && awayFrom(nearest) <= MEASURED_WITHIN_MS ? nearest : sizes;
  return shown ? `${text} · ${Count.whole(shown.before)} → ${Count.whole(shown.after)} · ${When.stamp(at)}` : text;
};

export const Usage = { compacted };
