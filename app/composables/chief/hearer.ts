import type { ComputedRef } from "vue";
import type { AgentTalk } from "~/composables/conversation";

export interface HearerOptions {
  isChiefs: () => boolean;
  isOnScreen: () => boolean;
}

export interface Hearer {
  hearer: ComputedRef<ReturnType<typeof $chief> | ReturnType<typeof $composer>["draft"]["below"]>;
  key: ComputedRef<string>;
  said: AgentTalk;
}

export const useHearer = ({ isChiefs, isOnScreen }: HearerOptions): Hearer => {
  const chief = $chief();
  const { draft } = $composer();
  const hearer = computed(() => (isChiefs() ? chief : draft.below));
  const key = computed(() => (isChiefs() || isOnScreen() ? (hearer.value?.talk ?? "") : ""));
  const said = useTalk({ key, since: () => hearer.value?.since ?? 0 });
  return { hearer, key, said };
};
