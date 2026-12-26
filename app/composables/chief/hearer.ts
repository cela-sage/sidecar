import type { ComputedRef } from "vue";
import type { AgentTalk } from "~/composables/conversation";

export interface HearerOptions {
  /** The prompt is Chief of Staff's own. */
  isChiefs: () => boolean;
  /** Nothing is read for a prompt that is out of sight. */
  isOnScreen: () => boolean;
}

export interface Hearer {
  /** Chief of Staff or the Project Lead, where it hears a prompt with no chat over it. */
  hearer: ComputedRef<ReturnType<typeof $chief> | ReturnType<typeof $composer>["draft"]["below"]>;
  key: ComputedRef<string>;
  said: AgentTalk;
}

/** Who hears a prompt that has no chat of its own over it, with what was said between the two of them. */
export const useHearer = ({ isChiefs, isOnScreen }: HearerOptions): Hearer => {
  const chief = $chief();
  const { draft } = $composer();
  const hearer = computed(() => (isChiefs() ? chief : draft.below));
  const key = computed(() => (isOnScreen() ? (hearer.value?.talk ?? "") : ""));
  const said = useTalk({
    elsewhere: () => (isChiefs() ? chief.setUp : undefined),
    key,
    since: () => hearer.value?.since ?? 0,
  });
  return { hearer, key, said };
};
