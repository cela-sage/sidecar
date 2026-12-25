import type { PageElement } from "../../../shared/types/pick.ts";
import { clip } from "../../../shared/utils/text.ts";
import { hasClosest, norm } from "./blocks.ts";

const OUTER = "html, body, head";
const TEXT_MAX = 2000;
const HTML_MAX = 4000;
const VALUE_MAX = 200;

// An empty initial value means the property is always worth saying, since it is what sizes or paints the element.
const LOOK: Record<string, string> = {
  display: "",
  position: "static",
  top: "auto",
  right: "auto",
  bottom: "auto",
  left: "auto",
  width: "",
  height: "",
  margin: "0px",
  padding: "0px",
  border: "",
  "border-radius": "0px",
  "box-sizing": "content-box",
  gap: "normal",
  "flex-direction": "row",
  "align-items": "normal",
  "justify-content": "normal",
  "grid-template-columns": "none",
  color: "",
  "background-color": "rgba(0, 0, 0, 0)",
  "background-image": "none",
  "font-family": "",
  "font-size": "",
  "font-weight": "400",
  "line-height": "normal",
  "text-align": "start",
  "box-shadow": "none",
  opacity: "1",
  "z-index": "auto",
  overflow: "visible",
  transform: "none",
};

// A shape inside an icon is drawn by the icon, so the icon is what the pointer means.
export const elementAt = (target: unknown, wide = false): Element | undefined => {
  if (!hasClosest(target) || target.matches(OUTER)) return undefined;
  const el = target.closest("svg") ?? target;
  return wide ? aroundOf(el) : el;
};

// A wrapper drawn on the same box would light nothing new, so ⌥ climbs to the first box that is bigger.
const aroundOf = (el: Element): Element => {
  const { height, width } = el.getBoundingClientRect();
  for (let up = el.parentElement; up && !up.matches(OUTER); up = up.parentElement) {
    const box = up.getBoundingClientRect();
    if (box.width > width + 1 || box.height > height + 1) return up;
  }
  return el;
};

export const originIn = (doc: Document, root: Document): { x: number; y: number } => {
  let x = 0;
  let y = 0;
  for (let at = doc; at !== root;) {
    const frame = at.defaultView?.frameElement;
    if (!frame) break;
    const box = frame.getBoundingClientRect();
    x += box.x + frame.clientLeft;
    y += box.y + frame.clientTop;
    at = frame.ownerDocument;
  }
  return { x, y };
};

export const rectIn = (el: Element, root: Document): DOMRect => {
  const box = el.getBoundingClientRect();
  const { x, y } = originIn(el.ownerDocument, root);
  return new DOMRect(box.x + x, box.y + y, box.width, box.height);
};

// Another origin's frame answers null, and is reached only through the agent it runs, or not at all.
export const framesIn = (doc: Document): Document[] => {
  const out = [doc];
  for (const frame of doc.querySelectorAll("iframe")) {
    const inner = frame.contentDocument;
    if (inner?.documentElement) out.push(...framesIn(inner));
  }
  return out;
};

export const pathOf = (node: Element): string => {
  const parts: string[] = [];
  const doc = node.ownerDocument;
  for (let n: Element | undefined = node; n && n !== doc?.body; n = n.parentElement ?? undefined) {
    if (n.id) {
      const id = "CSS" in globalThis && CSS.escape ? CSS.escape(n.id) : n.id;
      parts.unshift(`#${id}`);
      break;
    }
    const tag = n.tagName.toLowerCase();
    const parent = n.parentElement;
    const kin = parent ? [...parent.children].filter((c) => c.tagName === n.tagName) : [];
    parts.unshift(kin.length > 1 ? `${tag}:nth-of-type(${kin.indexOf(n) + 1})` : tag);
  }
  return parts.join(" > ");
};

export const nameOf = (el: Element): string => {
  const [first] = el.classList;
  if (el.id) return `${el.localName}#${el.id}`;
  return first ? `${el.localName}.${first}` : el.localName;
};

const stepOf = (el: Element): string => {
  const classes = [...el.classList].slice(0, 2).map((one) => `.${CSS.escape(one)}`);
  return `${CSS.escape(el.localName)}${classes.join("")}`;
};

interface OnlyOptions {
  el: Element;
  scope: Document | Element;
  selector: string;
}

const isOnly = ({ el, scope, selector }: OnlyOptions): boolean => {
  try {
    const found = scope.querySelectorAll(selector);
    return found.length === 1 && found[0] === el;
  } catch {
    return false;
  }
};

const nthOf = (el: Element): string => {
  const kin = el.parentElement ? [...el.parentElement.children].filter((one) => one.localName === el.localName) : [];
  return kin.length > 1 ? `:nth-of-type(${kin.indexOf(el) + 1})` : "";
};

const selectorOf = (el: Element): string => {
  const doc = el.ownerDocument;
  if (el.id && isOnly({ el, scope: doc, selector: `#${CSS.escape(el.id)}` })) return `#${CSS.escape(el.id)}`;
  const parts: string[] = [];
  for (let node: Element | undefined = el; node && !node.matches(OUTER); node = node.parentElement ?? undefined) {
    const parent = node.parentElement;
    const step = stepOf(node);
    const alone = !parent || isOnly({ el: node, scope: parent, selector: `:scope > ${step}` });
    parts.unshift(alone ? step : `${step}${nthOf(node)}`);
    const chain = parts.join(" > ");
    if (isOnly({ el, scope: doc, selector: chain })) return chain;
    if (parent?.id && isOnly({ el, scope: doc, selector: `#${CSS.escape(parent.id)} > ${chain}` }))
      return `#${CSS.escape(parent.id)} > ${chain}`;
  }
  const full: string[] = [];
  for (let node: Element | undefined = el; node && !node.matches(OUTER); node = node.parentElement ?? undefined)
    full.unshift(`${CSS.escape(node.localName)}${nthOf(node)}`);
  return ["body", ...full].join(" > ");
};

const textOf = (el: Element): string => {
  const said = el.getAttribute("aria-label") || el.getAttribute("title") || el.getAttribute("alt") || undefined;
  const words = "innerText" in el && typeof el.innerText === "string" ? el.innerText : (el.textContent ?? undefined);
  return clip(norm(words) || norm(said), TEXT_MAX);
};

const stylesOf = (el: Element): Record<string, string> => {
  const look = el.ownerDocument.defaultView?.getComputedStyle(el);
  const out: Record<string, string> = {};
  if (!look) return out;
  for (const [name, initial] of Object.entries(LOOK)) {
    const value = look.getPropertyValue(name);
    if (value && value !== initial && !(name === "border" && value.startsWith("0px")))
      out[name] = clip(value, VALUE_MAX);
  }
  return out;
};

export const readElement = (el: Element, root: Document): PageElement => {
  const attributes: Record<string, string> = {};
  for (const { name, value } of el.attributes) attributes[name] = clip(value, VALUE_MAX);
  const box = rectIn(el, root);
  return {
    attributes,
    box: { height: box.height, width: box.width, x: box.x, y: box.y },
    html: clip(el.outerHTML, HTML_MAX),
    label: nameOf(el),
    selector: selectorOf(el),
    styles: stylesOf(el),
    tag: el.localName,
    text: textOf(el),
  };
};

export const findIn = (docs: Document[], selector: string): Element | undefined => {
  for (const doc of docs) {
    try {
      const found = doc.querySelector(selector);
      if (found) return found;
    } catch {
      return undefined;
    }
  }
  return undefined;
};
