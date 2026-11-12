export const $comment = defineStore(() => {
  const isInlineArmed = ref(false);
  const isInlineAsk = ref(false);

  return { isInlineArmed, isInlineAsk };
});
