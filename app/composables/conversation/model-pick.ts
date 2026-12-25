import { useNow } from "@vueuse/core";
import type { ComputedRef } from "vue";
import type { AgentTalk } from "./talk.ts";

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
export const useModelPick = ({ isBusy, key, live }: AgentTalk): ModelPick => {
  const { choice } = $conversation();
  const now = useNow({ interval: 1000 });
  // A turn that lands after a pick names the model and the level the session really runs, switched, refused or lowered.
  const hasLandedSince = (at: number): boolean => (live.stream.value.findLast((turn) => turn.model)?.at ?? 0) > at;
  const model = computed(() => {
    const pick = choice.models[key.value];
    return choice.waiting[key.value] ?? (!pick || hasLandedSince(pick.at) ? live.model.value : pick.value);
  });
  const effort = computed(() => {
    const pick = choice.efforts[key.value];
    return !pick || hasLandedSince(pick.at) ? live.effort.value : pick.value;
  });
  const isPicked = computed(
    () =>
      !!choice.waiting[key.value] ||
      [choice.models[key.value], choice.efforts[key.value]].some((pick) => !!pick && !hasLandedSince(pick.at)),
  );
  const hasSwitchedSince = (at: number): boolean =>
    hasLandedSince(at) ||
    live.stream.value.some((turn) => turn.kind === "printed" && turn.at > at && turn.text.startsWith("Set model to"));
  const isWaiting = computed(() => {
    const pick = choice.models[key.value];
    return !!pick && !hasSwitchedSince(pick.at) && now.value.getTime() - pick.at > NOT_SWITCHED_MS;
  });
  const isDropped = computed(() => isWaiting.value && !isBusy.value && !choice.models[key.value]?.isResent);
  return { effort, isDropped, isPicked, isWaiting, model };
};

/** The mode a conversation runs in, where a move stands in until a turn names it. */
export const useModePick = ({ key, live }: AgentTalk): ComputedRef<string | undefined> => {
  const { choice } = $conversation();
  return computed(() => {
    const move = choice.modes[key.value];
    if (!move) return live.mode.value;
    const newest = live.stream.value.findLast((turn) => turn.mode);
    return newest && newest.at > move.at ? live.mode.value : move.value;
  });
};
