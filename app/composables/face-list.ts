import type { IconName } from "@cela/design";
import type { InjectionKey } from "vue";

export interface FaceList {
  count?: number;
  /** The button that opens the folded list, so the open list drops from under it. */
  hold: (button?: HTMLElement) => void;
  icon: IconName;
  isFolded: boolean;
  isOpen: boolean;
  label: string;
  region: string;
  toggle: () => void;
}

export const FACE_LIST: InjectionKey<FaceList> = Symbol("face-list");

// The folded list's button reads its split from here, so it can sit in the split's column or in a face's head.
export const useFaceList = (): FaceList | undefined => inject(FACE_LIST, undefined);
