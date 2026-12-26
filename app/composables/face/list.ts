import type { IconName } from "@cela/design";
import type { InjectionKey } from "vue";

export interface FaceList {
  count?: number;
  hold: (button?: HTMLElement) => void;
  icon: IconName;
  isFolded: boolean;
  isOpen: boolean;
  label: string;
  region: string;
  toggle: () => void;
}

export const FACE_LIST: InjectionKey<FaceList> = Symbol("face-list");

export const useFaceList = (): FaceList | undefined => inject(FACE_LIST, undefined);
