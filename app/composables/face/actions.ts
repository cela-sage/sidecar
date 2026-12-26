import type { InjectionKey, Ref } from "vue";

export const FACE_ACTIONS: InjectionKey<Ref<HTMLElement | undefined>> = Symbol("face-actions");

export const useFaceActions = (): Ref<HTMLElement | undefined> => {
  const stage = $face();
  return inject(
    FACE_ACTIONS,
    computed(() => stage.actions),
  );
};
