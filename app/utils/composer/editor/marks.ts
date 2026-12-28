import { Extension, type InputRule, markInputRule } from "@tiptap/core";

// TipTap's own rules take a star beside a space, so "2 * 3 * 4" would lose its stars to an italic 3.
const SIGNS: Record<string, readonly RegExp[]> = {
  bold: [/(?<![\w*])\*\*(?!\s)((?:(?!\*\*).)+)(?<!\s)\*\*$/, /(?<![\w_])__(?!\s)((?:(?!__).)+)(?<!\s)__$/],
  code: [/(?<!`)`([^`]+)`$/],
  italic: [/(?<![\w*])\*(?![\s*])([^*]+)(?<!\s)\*$/, /(?<![\w_])_(?![\s_])([^_]+)(?<!\s)_$/],
  strike: [/(?<![\w~])~~(?!\s)([^~]+)(?<!\s)~~$/],
};

/** The signs that turn into formatting once the second one is typed. */
export const PromptMarks = Extension.create({
  name: "promptMarks",
  addInputRules(): InputRule[] {
    const { marks } = this.editor.schema;
    return Object.entries(SIGNS).flatMap(([name, signs]) => {
      const type = marks[name];
      return type ? signs.map((find) => markInputRule({ find, type })) : [];
    });
  },
});
