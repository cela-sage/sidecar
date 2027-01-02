import { Syntax } from "@cela/design/syntax";
import { escape } from "es-toolkit";
import type { ComputedRef, Ref } from "vue";

const sideOf = async (rows: readonly DiffRow[], language?: string): Promise<Map<DiffRow, string>> => {
  const html = await Syntax.html({ language, text: rows.map((row) => row.text).join("\n") });
  const lines = html.split("\n");
  return new Map(rows.map((row, index) => [row, lines[index] ?? ""]));
};

// A row alone doesn't say it stands in a comment or a script, so the file before and the file after are each read whole.
const colored = async (rows: readonly DiffRow[], language?: string): Promise<string[]> => {
  const code = rows.filter((row) => row.kind !== "hunk");
  const [before, after] = await Promise.all([
    sideOf(
      code.filter((row) => row.kind !== "add"),
      language,
    ),
    sideOf(
      code.filter((row) => row.kind !== "remove"),
      language,
    ),
  ]);
  return rows.map((row) => after.get(row) ?? before.get(row) ?? escape(row.text));
};

/** Highlighting lands async, so v-html gets escaped plain text first and never raw, unescaped code. */
export const useHighlightedRows = (
  rows: ComputedRef<readonly DiffRow[]>,
  language: ComputedRef<string | undefined>,
): Ref<string[]> => {
  const highlighted = ref<string[]>([]);
  let ticket = 0;

  watch(
    [rows, language],
    async ([list, named]) => {
      const mine = ++ticket;
      highlighted.value = list.map((row) => escape(row.text));
      const done = await colored(list, named);
      if (mine === ticket) highlighted.value = done;
    },
    { immediate: true },
  );

  return highlighted;
};
