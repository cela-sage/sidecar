import type { Ref } from "vue";

export interface BoardFold {
  isFolded: Ref<boolean>;
  toggle: () => void;
}

export const useBoardFold = (slug: () => string): BoardFold => {
  const boards = $boards();
  const isFolded = ref(true);

  watch(slug, () => (isFolded.value = true));
  watch(
    [() => boards.asked, slug],
    ([asked, at]) => {
      if (asked !== at) return;
      isFolded.value = false;
      boards.asked = undefined;
    },
    { immediate: true },
  );

  return {
    isFolded,
    toggle: () => {
      isFolded.value = !isFolded.value;
    },
  };
};
