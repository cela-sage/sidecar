import { useLocalStorage } from "@vueuse/core";

export const $artifact = defineStore(() => {
  const isFull = ref(false);
  const canGrow = ref(false);
  const isListed = ref(false);
  const openedAt = useLocalStorage<Record<string, number>>("sc:opened", {});
  const link = ref<string>();
  const isWriting = ref(false);
  const isTyping = ref(false);
  const note = shallowRef<() => void>();

  watch(isFull, (full) => {
    if (!full) isListed.value = false;
  });

  const toggleFull = (): void => {
    if (canGrow.value) isFull.value = !isFull.value;
  };

  const markOpened = (slug: string): void => {
    openedAt.value = { ...openedAt.value, [slug]: Date.now() };
  };

  return { canGrow, isFull, isListed, isTyping, isWriting, link, markOpened, note, openedAt, toggleFull };
});
