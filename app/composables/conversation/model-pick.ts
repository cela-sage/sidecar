import { useNow } from "@vueuse/core";
import type { ComputedRef } from "vue";
import type { Talk } from "./talk.ts";

const NOT_SWITCHED_MS = 6000;

export interface ModelPick {
  effort: ComputedRef<string | undefined>;
  /** A pick Claude Code lost, which has not been sent once more yet. */
  isDropped: ComputedRef<boolean>;
  isPicked: ComputedRef<boolean>;
  isWaiting: ComputedRef<boolean>;
  model: ComputedRef<string | undefined>;
}

/** The model and level a conversation runs with, where a pick stands in until a turn names what really runs. */
export const useModelPick = ({ isBusy, key, live }: Talk): ModelPick => {
  const prompt = $prompt();
  const now = useNow({ interval: 1000 });
  // A turn that lands after a pick names the model and the level the session really runs, switched, refused or lowered.
  const hasLandedSince = (at: number): boolean => (live.stream.value.findLast((turn) => turn.model)?.at ?? 0) > at;
  const model = computed(() => {
    const pick = prompt.chosen[key.value];
    return prompt.holding[key.value] ?? (!pick || hasLandedSince(pick.at) ? live.model.value : pick.model);
  });
  const effort = computed(() => {
    const pick = prompt.leveled[key.value];
    return !pick || hasLandedSince(pick.at) ? live.effort.value : pick.level;
  });
  const isPicked = computed(
    () =>
      !!prompt.holding[key.value] ||
      [prompt.chosen[key.value], prompt.leveled[key.value]].some((pick) => !!pick && !hasLandedSince(pick.at)),
  );
  const hasSwitchedSince = (at: number): boolean =>
    hasLandedSince(at) ||
    live.stream.value.some((turn) => turn.kind === "printed" && turn.at > at && turn.text.startsWith("Set model to"));
  const isWaiting = computed(() => {
    const pick = prompt.chosen[key.value];
    return !!pick && !hasSwitchedSince(pick.at) && now.value.getTime() - pick.at > NOT_SWITCHED_MS;
  });
  const isDropped = computed(() => isWaiting.value && !isBusy.value && !prompt.chosen[key.value]?.isResent);
  return { effort, isDropped, isPicked, isWaiting, model };
};

/** The mode a conversation runs in, where a move stands in until a turn names it. */
export const useModePick = ({ key, live }: Talk): ComputedRef<string | undefined> => {
  const prompt = $prompt();
  return computed(() => {
    const move = prompt.moved[key.value];
    if (!move) return live.mode.value;
    const newest = live.stream.value.findLast((turn) => turn.mode);
    return newest && newest.at > move.at ? live.mode.value : move.mode;
  });
};
