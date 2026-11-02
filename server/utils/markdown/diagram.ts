import { renderMermaidSVGAsync } from "beautiful-mermaid";
import type { DrawnDiagram } from "../../../shared/types/diagram.ts";
import { DIAGRAM_CSS } from "./css.ts";

// The svg sets its own --bg, so the page's arrives through a bridge; --muted, --accent, --surface and --border inherit by name.
const THEME = { bg: "var(--page-bg)", fg: "var(--ink)", transparent: true };
const SVG_STYLE = /<style>([\s\S]*?)<\/style>/g;
const DEFS = /<defs>[\s\S]*?<\/defs>/;
const SHAPE = /<(?:circle|ellipse|line|path|polygon|polyline|rect|text)[\s/>]/;
const FLOWCHART = /^\s*(?:graph|flowchart)\s/i;
const DANGLING = /(?:-->|---|==>|===|-\.->|-\.-)\s*(?:\|[^|]*\|?)?$/;
const FOREIGN_TAG = /<(?!\/?(?:circle|defs|ellipse|g|line|marker|path|polygon|polyline|rect|style|svg|text|tspan)[\s/>])/;
const HANDLER = /\son\w+\s*=/i;
const ATTRIBUTE_VALUE = /"[^"]*"/g;
// An id may hold a hyphen, so the parser reads a glued `A-->B` as one node named `A--` and draws nothing wrong enough to throw.
const GLUED_ARROW = /data-id="[^"]*(?:--|-")/;

const countOf = (line: string, marks: RegExp): number => line.match(marks)?.length ?? 0;

// The parser drops what it cannot read and draws the rest, so a flowchart cut off mid-line is told apart here.
const isCutOff = (text: string): boolean => {
  if (!FLOWCHART.test(text)) return false;
  return text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => !line.startsWith("%%"))
    .some((line) => DANGLING.test(line) || countOf(line, /[[({]/g) > countOf(line, /[\])}]/g));
};

// The chat injects this into its own document, so anything outside the renderer's vocabulary fails closed into a code block.
const isInert = (svg: string): boolean => !FOREIGN_TAG.test(svg) && !HANDLER.test(svg.replace(ATTRIBUTE_VALUE, '""'));

const isDrawn = (svg: string): boolean => SHAPE.test(svg.replace(DEFS, "")) && !GLUED_ARROW.test(svg);

const block = async (text: string, css: Set<string>): Promise<string | undefined> => {
  if (isCutOff(text)) return undefined;
  const svg = await renderMermaidSVGAsync(text, THEME).catch(() => undefined);
  if (!svg || !isDrawn(svg) || !isInert(svg)) return undefined;
  const width = Math.ceil(Number(/width="([\d.]+)"/.exec(svg)?.[1]));
  // A comment quotes its block's text, so the CSS leaves the svg, minus the Google Fonts import the offline page never wants.
  const bare = svg.replace(SVG_STYLE, (_, rules: string) => {
    css.add(rules.replace(/@import url\([^)]*\);/g, "").trim());
    return "";
  });
  return `<div class="diagram" style="--natural:${width}px">${bare}</div>`;
};

const whole = async (text: string): Promise<DrawnDiagram | undefined> => {
  const css = new Set<string>();
  const html = await block(text, css);
  return html ? { css: [DIAGRAM_CSS, ...css].join("\n"), html } : undefined;
};

export const Diagram = { block, whole };
