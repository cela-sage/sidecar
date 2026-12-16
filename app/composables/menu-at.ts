import type { PopoverPoint } from "@cela/design";
import type { Ref } from "vue";

export interface MenuAt {
  isOpen: Ref<boolean>;
  point: Ref<PopoverPoint>;
  openAt: (x: number, y: number) => void;
}

export const useMenuAt = (): MenuAt => {
  const isOpen = ref(false);
  const point = ref<PopoverPoint>({ x: 0, y: 0 });
  const openAt = (x: number, y: number): void => {
    point.value = { x, y };
    isOpen.value = true;
  };
  return { isOpen, openAt, point };
};
