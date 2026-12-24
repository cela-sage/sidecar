import type { InjectionKey, Ref } from "vue";

export const FACE_ACTIONS: InjectionKey<Ref<HTMLElement | undefined>> = Symbol("face-actions");

// The pane has one head, so what a page can do sits there, or in its own head while it fills the window.
export const useFaceActions = (): Ref<HTMLElement | undefined> => {
  const stage = $face();
  return inject(
    FACE_ACTIONS,
    computed(() => stage.actions),
  );
};
