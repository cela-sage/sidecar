import tokens from "@cela/design/tokens.json";
import type * as MonacoApi from "monaco-editor";
import type { Theme } from "~/composables/useTheme";

const VALUES = new Map(tokens.color.tokens.map((token) => [token.name, token.value]));

// Monaco takes only hex, so an Ink value, rgba included, becomes #rrggbbaa.
const hexOf = ({ name, theme, alpha = "" }: { name: string; theme: Theme; alpha?: string }): string => {
  const value = VALUES.get(name);
  const color = typeof value === "string" ? value : value?.[theme];
  if (!color) throw new Error(`EditorTheme: Ink has no colour ${name}`);
  if (color.startsWith("#")) return `${color}${alpha}`;
  const [r = 0, g = 0, b = 0, a = 1] = (/\(([^)]+)\)/.exec(color)?.[1] ?? "").split(",").map(Number);
  const byte = (n: number): string => Math.round(n).toString(16).padStart(2, "0");
  return `#${byte(r)}${byte(g)}${byte(b)}${byte(a * 255)}`;
};

const ROLES: [token: string, color: string, fontStyle?: string][] = [
  ["", "ink"],
  ["comment", "code-comment", "italic"],
  ["keyword", "code-keyword"],
  ["keyword.json", "code-type"],
  ["keyword.md", "code-keyword"],
  ["operator", "ink-secondary"],
  ["delimiter", "ink-secondary"],
  ["string", "code-string"],
  ["string.escape", "code-number"],
  ["string.key.json", "code-function"],
  ["string.link", "code-function"],
  ["regexp", "code-number"],
  ["number", "code-number"],
  ["constant", "code-number"],
  ["type", "code-type"],
  ["identifier", "ink"],
  ["variable", "ink"],
  ["variable.predefined", "code-type"],
  ["predefined", "code-function"],
  ["annotation", "code-function"],
  ["tag", "code-keyword"],
  ["metatag", "code-keyword"],
  ["key", "code-function"],
  ["attribute.name", "code-function"],
  ["attribute.name.css", "ink"],
  ["attribute.value", "code-string"],
  ["invalid", "code-error"],
  ["emphasis", "ink", "italic"],
  ["strong", "ink", "bold"],
];

// Monaco stacks a changed word's tint on its line's, so one diff token reads a step stronger on the word.
const colorsOf = (theme: Theme): MonacoApi.editor.IColors => {
  const of = (name: string, alpha?: string): string => hexOf({ name, theme, alpha });
  return {
    "diffEditor.diagonalFill": of("line"),
    "diffEditor.insertedLineBackground": of("diff-add-bg"),
    "diffEditor.insertedTextBackground": of("diff-add-bg"),
    "diffEditor.removedLineBackground": of("diff-remove-bg"),
    "diffEditor.removedTextBackground": of("diff-remove-bg"),
    "diffEditor.unchangedRegionBackground": of("surface"),
    "diffEditor.unchangedRegionForeground": of("ink-tertiary"),
    "editor.background": of("surface-raised"),
    "editor.findMatchBackground": of("code-number", "44"),
    "editor.foreground": of("ink"),
    "editor.lineHighlightBackground": of("line"),
    "editor.selectionBackground": of("ink", "33"),
    "editor.selectionHighlightBackground": of("ink", "1a"),
    "editor.wordHighlightBackground": of("ink", "1a"),
    ...Object.fromEntries([1, 2, 3, 4, 5, 6].map((depth) => [`editorBracketHighlight.foreground${depth}`, of("ink")])),
    "editorBracketHighlight.unexpectedBracket.foreground": of("code-error"),
    "editorBracketMatch.background": of("line"),
    "editorBracketMatch.border": of("line-strong"),
    "editorCursor.foreground": of("ink"),
    "editorGutter.background": of("surface-raised"),
    "editorHoverWidget.background": of("surface"),
    "editorHoverWidget.border": of("line"),
    "editorIndentGuide.background1": of("line"),
    "editorLineNumber.activeForeground": of("ink"),
    "editorLineNumber.foreground": of("ink-tertiary"),
    "editorSuggestWidget.background": of("surface"),
    "editorSuggestWidget.selectedBackground": of("line"),
    "editorWhitespace.foreground": of("ink", "1d"),
    "editorWidget.background": of("surface"),
    "scrollbarSlider.activeBackground": of("ink-tertiary", "99"),
    "scrollbarSlider.background": of("ink-tertiary", "4d"),
    "scrollbarSlider.hoverBackground": of("ink-tertiary", "80"),
  };
};

const themeOf = (theme: Theme): MonacoApi.editor.IStandaloneThemeData => ({
  base: theme === "dark" ? "vs-dark" : "vs",
  colors: colorsOf(theme),
  inherit: true,
  rules: ROLES.map(([token, color, fontStyle]) => ({
    foreground: hexOf({ name: color, theme }).slice(1),
    token,
    ...(fontStyle ? { fontStyle } : {}),
  })),
});

const nameOf = (theme: Theme): string => `sidecar-${theme}`;

const THEMES: Theme[] = ["dark", "light"];

export const EditorTheme = { nameOf, themeOf, THEMES };
