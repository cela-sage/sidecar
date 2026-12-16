import { NONE, plain, type InkShape } from "./entry.ts";

export const DRAWINGS = {
  mermaid: plain({
    content: "text",
    example: "```mermaid\nflowchart LR\n  A --> B\n```",
    form: "fence",
    language: "mermaid",
    props: NONE,
    slash: {
      group: "Drawings",
      icon: "workflow",
      label: "Mermaid",
    },
    summary: "a diagram from its source",
    tags: ["pre"],
  }),
  svg: plain({
    content: "text",
    example: '```svg\n<svg viewBox="0 0 120 40"></svg>\n```',
    form: "fence",
    language: "svg",
    props: NONE,
    slash: {
      group: "Drawings",
      icon: "palette",
      label: "SVG",
    },
    summary: "a drawing in the theme's colours",
    tags: ["pre"],
  }),
  html: plain({
    content: "text",
    example: "```html\n<button>Count</button>\n```",
    form: "fence",
    language: "html",
    props: NONE,
    slash: { group: "Drawings", icon: "appWindow", label: "HTML" },
    summary: "a small widget, run in a sandbox",
    tags: ["pre"],
  }),
} satisfies Record<string, InkShape>;
