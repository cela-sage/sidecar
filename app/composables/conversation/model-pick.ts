import { useNow } from "@vueuse/core";
import type { ComputedRef } from "vue";
import type { AgentTalk } from "./talk.ts";

const NOT_SWITCHED_MS = 6000;

export interface ModelPick {
  effort: ComputedRef<string | undefined>;
  isDropped: ComputedRef<boolean>;
  isPicked: ComputedRef<boolean>;
  isWaiting: ComputedRef<boolean>;
  model: ComputedRef<string | undefined>;
}

// The prompt can swap one talk for another on the same conversation, so each read asks which one it hears now.
export const useModelPick = (heard: () => AgentTalk): ModelPick => {
  const { choice } = $conversation();
  const now = useNow({ interval: 1000 });
  const key = computed(() => heard().key.value);
  const live = computed(() => heard().live);
  const hasLandedSince = (at: number): boolean =>
    (live.value.stream.value.findLast((turn) => turn.model)?.at ?? 0) > at;
  const model = computed(() => {
    const pick = choice.models[key.value];
    return choice.waiting[key.value] ?? (!pick || hasLandedSince(pick.at) ? live.value.model.value : pick.value);
  });
  const effort = computed(() => {
    const pick = choice.efforts[key.value];
    return !pick || hasLandedSince(pick.at) ? live.value.effort.value : pick.value;
  });
  const isPicked = computed(
    () =>
      !!choice.waiting[key.value] ||
      [choice.models[key.value], choice.efforts[key.value]].some((pick) => !!pick && !hasLandedSince(pick.at)),
  );
  const hasSwitchedSince = (at: number): boolean =>
    hasLandedSince(at) ||
    live.value.stream.value.some(
      (turn) => turn.kind === "printed" && turn.at > at && turn.text.startsWith("Set model to"),
    );
  const isWaiting = computed(() => {
    const pick = choice.models[key.value];
    return !!pick && !hasSwitchedSince(pick.at) && now.value.getTime() - pick.at > NOT_SWITCHED_MS;
  });
  const isDropped = computed(() => isWaiting.value && !heard().isBusy.value && !choice.models[key.value]?.isResent);
  return { effort, isDropped, isPicked, isWaiting, model };
};

export const useModePick = (heard: () => AgentTalk): ComputedRef<string | undefined> => {
  const { choice } = $conversation();
  return computed(() => {
    const { key, live } = heard();
    const move = choice.modes[key.value];
    if (!move) return live.mode.value;
    const newest = live.stream.value.findLast((turn) => turn.mode);
    return newest && newest.at > move.at ? live.mode.value : move.value;
  });
};
