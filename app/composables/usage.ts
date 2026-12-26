import { createSharedComposable, useNow } from "@vueuse/core";
import type { ComputedRef } from "vue";
import type { PlanView } from "~/utils/plan";

const TICK_MS = 30_000;

export const usePlan = createSharedComposable((): ComputedRef<PlanView> => {
  const usage = $usage();
  const now = useNow({ interval: TICK_MS });
  return computed(() => Plan.view(usage.plan, now.value.getTime()));
});
