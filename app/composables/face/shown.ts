import type { InjectionKey, Ref } from "vue";

export const FACE_SHOWN: InjectionKey<Ref<boolean>> = Symbol("face-shown");

export type FaceRoot = ReturnType<typeof useTemplateRef<HTMLElement>>;

export const FACE_ROOT: InjectionKey<FaceRoot> = Symbol("face-root");

// A face kept mounted behind another reads false, so its shortcuts and the shared artifact state stand down.
export const useFaceShown = (): Ref<boolean> => {
  return inject(FACE_SHOWN, ref(true));
};

// The sidebar sits beside the composer, so a face binds its keys to focus inside its root and the composer keeps its own.
export const useFaceRoot = (): (() => HTMLElement | undefined) => {
  const root = inject(FACE_ROOT, undefined);
  return () => root?.value ?? undefined;
};
