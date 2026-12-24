import { createSharedComposable } from "@vueuse/core";
import type { ComputedRef, Ref } from "vue";
import type { DockTab } from "~~/shared/types/dock";
import type { RunConfig } from "~~/shared/types/run";
import type { Maybe, MaybeComputed } from "~/composables/conversation/list";
import type { DockProject } from "~/stores/dock";

export interface FrontRun {
  config: MaybeComputed<RunConfig>;
  isFailed: ComputedRef<boolean>;
  isRunning: ComputedRef<boolean>;
  project: Ref<DockProject>;
  /** The sentence of a start or a stop that was refused, until the next one. */
  refused: Maybe<string>;
  run: (one?: RunConfig) => Promise<void>;
  stop: () => Promise<void>;
  tab: MaybeComputed<DockTab>;
}

export const useFrontRun = createSharedComposable((): FrontRun => {
  const runs = $runs();
  const dock = $dock();
  const refused = ref<string>();
  const project = computed(() => dock.home);
  const config = computed(() => runs.pickedOf(project.value.key));
  const tab = computed(() => (config.value ? runs.tabOf(project.value.key, config.value.id) : undefined));
  const isRunning = computed(() => tab.value?.status === "running");
  const isFailed = computed(() => !!refused.value || tab.value?.status === "failed");

  const run = async (one = config.value): Promise<void> => {
    if (!one) return;
    refused.value = undefined;
    refused.value = await runs.start(project.value.key, one);
  };

  const stop = async (): Promise<void> => {
    if (!tab.value) return;
    refused.value = undefined;
    refused.value = await runs.stop(tab.value);
  };

  watch(
    () => project.value.key,
    (key) => {
      refused.value = undefined;
      if (project.value.project) void runs.load(key);
    },
    { immediate: true },
  );

  return { config, isFailed, isRunning, project, refused, run, stop, tab };
});
