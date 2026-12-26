import type { InjectionKey, Ref } from "vue";

export const FACE_SHOWN: InjectionKey<Ref<boolean>> = Symbol("face-shown");

export type FaceRoot = ReturnType<typeof useTemplateRef<HTMLElement>>;

export const FACE_ROOT: InjectionKey<FaceRoot> = Symbol("face-root");

export const useFaceShown = (): Ref<boolean> => {
  return inject(FACE_SHOWN, ref(true));
};

export const useFaceRoot = (): (() => HTMLElement | undefined) => {
  const root = inject(FACE_ROOT, undefined);
  return () => root?.value ?? undefined;
};
