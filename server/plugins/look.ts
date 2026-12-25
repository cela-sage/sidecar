import { sweepEvery } from "~~/lib/sidecar/paths.ts";
import { DomainLooks } from "~~/server/utils/look/domain.ts";
import { Sprout } from "~~/server/utils/look/sprout.ts";

const SWEEP_MS = 60_000;

export default defineNitroPlugin((nitro) => {
  DomainLooks.settle();
  const stop = sweepEvery(SWEEP_MS, () => void Sprout.dress());
  nitro.hooks.hook("close", stop);
});
