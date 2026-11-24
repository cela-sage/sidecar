import type { ElementPick } from "../types/pick.ts";

const TEXT_MAX = 2000;
const HTML_MAX = 8000;

export interface PickThreadRef {
  n: number;
  slug: string;
}

const cut = (text: string, max: number): string => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** The markup the block carries, so the card can list exactly what is sent. */
const htmlOf = (pick: ElementPick): string => cut(pick.html, HTML_MAX);

const json = (value: unknown): string => JSON.stringify(value).replace(/</g, "\\u003c");

const attr = (value: string): string =>
  value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const elementOf = (pick: ElementPick, thread?: PickThreadRef): string =>
  [
    `<element tag="${attr(pick.tag)}" label="${attr(pick.label)}"${pick.picture ? ' has-screenshot="true"' : ""}${
      pick.page ? ` page="${attr(pick.page)}"` : ""
    }>`,
    `  <text>${json(cut(pick.text, TEXT_MAX))}</text>`,
    `  <selector>${json(pick.selector)}</selector>`,
    `  <attributes>${json(pick.attributes)}</attributes>`,
    `  <styles>${json(pick.styles)}</styles>`,
    `  <box>${json(pick.box)}</box>`,
    `  <html>${json(htmlOf(pick))}</html>`,
    ...(pick.picture ? [`  <picture>${pick.picture}</picture>`] : []),
    ...(thread ? [`  <thread slug="${attr(thread.slug)}" note="${thread.n}"/>`] : []),
    "</element>",
  ].join("\n");

const of = (picks: ElementPick[], threads: Map<string, PickThreadRef> = new Map()): string =>
  picks.length
    ? `<launch-selected-element>\n${picks.map((one) => elementOf(one, threads.get(one.id))).join("\n")}\n</launch-selected-element>`
    : "";

export const PickBlock = { htmlOf, of };
