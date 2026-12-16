import type { CommentHover } from "~/composables/chrome/state";

// Keyed by the frame that measured them, since a face kept mounted out of sight must not wipe a shown one's rings.
export const $comment = defineStore(() => {
  const isInlineArmed = ref(false);
  const isInlineAsk = ref(false);
  const outlines = ref<Partial<Record<string, CommentHover[]>>>({});
  const rings = computed(() => Object.values(outlines.value).flatMap((one) => one ?? []));

  const outline = (source: string, next: CommentHover[]): void => {
    if (!next.length && !outlines.value[source]?.length) return;
    outlines.value = { ...outlines.value, [source]: next };
  };

  return { isInlineArmed, isInlineAsk, outline, rings };
});
