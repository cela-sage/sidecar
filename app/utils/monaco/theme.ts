import type * as MonacoApi from "monaco-editor";

// The Claude app's code colours, sampled from its tool cards; types, numbers and escapes never show there, so they take the same brightness.
const INK = {
  escape: "#5cd0d6",
  function: "#70b8ff",
  keyword: "#cc7bf4",
  muted: "#9c9c9c",
  number: "#f9a066",
  property: "#f37c85",
  string: "#9be963",
  text: "#eaecf0",
  type: "#f2c66d",
} as const;

const CHROME = {
  add: "#37ac42",
  background: "#191919",
  bar: "#141414",
  border: "#262626",
  button: "#303030",
  lineHighlight: "#222222",
  remove: "#ff707b",
} as const;

const hex = (color: string): string => color.slice(1);

const theme: MonacoApi.editor.IStandaloneThemeData = {
  base: "vs-dark",
  colors: {
    "diffEditor.diagonalFill": "#33333380",
    // Monaco stacks a changed word's tint on its line's, so each alpha lands on the Claude app's solid tint over the background.
    "diffEditor.insertedLineBackground": "#499d4540",
    "diffEditor.insertedTextBackground": "#317a3480",
    "diffEditor.removedLineBackground": "#6d2d3140",
    "diffEditor.removedTextBackground": "#54282b80",
    "diffEditor.unchangedRegionBackground": CHROME.bar,
    "diffEditor.unchangedRegionForeground": INK.muted,
    "editor.background": CHROME.background,
    "editor.findMatchBackground": "#f9a06644",
    "editor.foreground": INK.text,
    "editor.lineHighlightBackground": CHROME.lineHighlight,
    "editor.selectionBackground": "#70b8ff33",
    "editor.selectionHighlightBackground": "#f2c66d33",
    "editor.wordHighlightBackground": "#ffffff1a",
    "editorBracketMatch.background": "#3a3a3a",
    "editorBracketMatch.border": "#3a3a3a",
    "editorCursor.foreground": INK.function,
    "editorGutter.background": CHROME.background,
    "editorHoverWidget.background": CHROME.bar,
    "editorHoverWidget.border": CHROME.border,
    "editorIndentGuide.background1": CHROME.lineHighlight,
    "editorLineNumber.activeForeground": INK.text,
    "editorLineNumber.foreground": INK.muted,
    "editorSuggestWidget.background": CHROME.bar,
    "editorSuggestWidget.selectedBackground": CHROME.border,
    "editorWhitespace.foreground": "#ffffff1d",
    "editorWidget.background": CHROME.bar,
    "scrollbarSlider.activeBackground": "#7a7a7a80",
    "scrollbarSlider.background": "#5a5a5a60",
    "scrollbarSlider.hoverBackground": "#6a6a6a80",
  },
  inherit: true,
  rules: [
    { foreground: hex(INK.text), token: "" },
    { fontStyle: "italic", foreground: hex(INK.muted), token: "comment" },
    { foreground: hex(INK.keyword), token: "keyword" },
    { foreground: hex(INK.number), token: "keyword.json" },
    { foreground: hex(INK.text), token: "operator" },
    { foreground: hex(INK.text), token: "delimiter" },
    { foreground: hex(INK.string), token: "string" },
    { foreground: hex(INK.escape), token: "string.escape" },
    { foreground: hex(INK.property), token: "string.key.json" },
    { foreground: hex(INK.function), token: "string.link" },
    { foreground: hex(INK.number), token: "number" },
    { foreground: hex(INK.number), token: "constant" },
    { foreground: hex(INK.escape), token: "regexp" },
    { foreground: hex(INK.type), token: "type" },
    { foreground: hex(INK.text), token: "identifier" },
    { foreground: hex(INK.property), token: "variable" },
    { foreground: hex(INK.type), token: "variable.predefined" },
    { foreground: hex(INK.function), token: "predefined" },
    { foreground: hex(INK.function), token: "annotation" },
    { foreground: hex(INK.property), token: "tag" },
    { foreground: hex(INK.property), token: "key" },
    { foreground: hex(INK.property), token: "metatag" },
    { fontStyle: "italic", foreground: hex(INK.number), token: "attribute.name" },
    { foreground: hex(INK.text), token: "attribute.name.css" },
    { foreground: hex(INK.string), token: "attribute.value" },
    { foreground: hex(INK.property), token: "keyword.md" },
    { fontStyle: "italic", foreground: hex(INK.keyword), token: "emphasis" },
    { fontStyle: "bold", foreground: hex(INK.number), token: "strong" },
  ],
};

// Bound on whatever wraps an editor, so its chrome, gutter plus and note tint take the same palette.
const cssVars = {
  "--ed-accent": INK.function,
  "--ed-add": "#499d4540",
  "--ed-add-ink": CHROME.add,
  "--ed-bar": CHROME.bar,
  "--ed-bg": CHROME.background,
  "--ed-border": CHROME.border,
  "--ed-button": CHROME.button,
  "--ed-ink": INK.text,
  "--ed-muted": INK.muted,
  "--ed-remove": "#6d2d3140",
  "--ed-remove-ink": CHROME.remove,
  "--ed-warn": INK.number,
} as const;

export const EditorTheme = { cssVars, name: "sidecar-dark", theme };
