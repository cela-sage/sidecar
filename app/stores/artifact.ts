export const $artifact = defineStore(() => {
  const isFull = ref(false);
  const canGrow = ref(false);
  const saved = $saved();
  const link = ref<string>();
  const isWriting = ref(false);
  const isTyping = ref(false);
  const note = shallowRef<() => void>();

  const toggleFull = (): void => {
    if (canGrow.value) isFull.value = !isFull.value;
  };

  const markOpened = (slug: string): void => {
    saved.artifact.openedAt = { ...saved.artifact.openedAt, [slug]: Date.now() };
  };

  return { canGrow, isFull, isTyping, isWriting, link, markOpened, note, toggleFull };
});
