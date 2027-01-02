import { Syntax, SyntaxRoles } from "@cela/design/syntax";

export interface CodeToken {
  text: string;
  color?: string;
}

export interface CodeTokensAsk {
  text: string;
  language?: string;
}

// A line of a Vue file doesn't say which part of it it stood in, so that is told by how it begins.
const openingOf = (line: string): string => {
  if (/^\s*(?:<|\{\{)/.test(line)) return "<template>";
  return /^\s*(?:[:@#]|v-|[\w-]+=")/.test(line) ? "<template><a" : '<script lang="ts">';
};

/** The lines of a piece of code in their colours, plain until its grammar is there. */
export const useCodeTokens = (ask: () => CodeTokensAsk): Ref<CodeToken[][]> => {
  const lines = shallowRef<CodeToken[][]>([]);
  watch(
    () => [ask().text, ask().language] as const,
    async ([text, language]) => {
      const rows = text.split("\n");
      lines.value = rows.map((row) => [{ text: row }]);
      if (!language || !Syntax.languages.includes(language)) return;
      const grammar = await Syntax.load(language);
      if (text !== ask().text) return;
      let state = language === "vue" ? grammar.read(openingOf(text)).state : undefined;
      lines.value = rows.map((row) => {
        const read = grammar.read(row, state);
        state = read.state;
        return read.tokens.map(({ at, role }, index) => ({
          text: row.slice(at, read.tokens[index + 1]?.at),
          ...(role === "text" || role === "name" ? {} : { color: `var(--${SyntaxRoles.colorOf(role)})` }),
        }));
      });
    },
    { immediate: true },
  );
  return lines;
};
