import { escape } from "es-toolkit";
import type { ComputedRef, Ref } from "vue";

/** Highlighting lands async, so v-html gets escaped plain text first and never raw, unescaped code. */
export const useHighlightedRows = (
  rows: ComputedRef<readonly { text: string }[]>,
  lang: ComputedRef<string>,
): Ref<string[]> => {
  const highlighted = ref<string[]>([]);
  let ticket = 0;

  watch(
    [rows, lang],
    async ([list, language]) => {
      const mine = ++ticket;
      highlighted.value = list.map((row) => escape(row.text));
      const done = await Promise.all(list.map((row) => Syntax.code(row.text, language)));
      if (mine === ticket) highlighted.value = done;
    },
    { immediate: true },
  );

  return highlighted;
};
