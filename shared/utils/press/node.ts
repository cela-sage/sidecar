import type { ElementNode, Node } from "comark";
import { partition } from "es-toolkit";
import type { AnswerItem } from "../answer.ts";
import { filled } from "../filled.ts";

const isElement = (node: Node): node is ElementNode => typeof node !== "string" && typeof node[0] === "string";

const isNamed = (node: Node, ...tags: string[]): node is ElementNode => isElement(node) && tags.includes(node[0]);

const textOf = (node: Node): string => {
  if (typeof node === "string") return node;
  if (!isElement(node)) return "";
  const [, , ...children] = node;
  return children.map(textOf).join("");
};

const paragraphsOf = (children: Node[]): string[] => {
  if (!children.some((one) => isNamed(one, "p", "ul", "ol")))
    return [children.map(textOf).join("").trim()].filter(Boolean);
  return children.flatMap((one) => (isNamed(one, "p") ? [textOf(one).trim()] : []));
};

const itemsOf = (children: Node[]): AnswerItem[] =>
  children.flatMap((one) => {
    if (!isNamed(one, "ul", "ol")) return [];
    const [, , ...items] = one;
    return items.filter(isElement).flatMap(([, , ...parts]) => {
      const [fences, words] = partition(parts, (part) => isNamed(part, "pre"));
      const drawn = fences.filter(isElement).find(([, { language }]) => language === "svg");
      const text = words.map(textOf).join("").trim();
      return text ? [{ text, ...filled({ svg: drawn && textOf(drawn).trim() }) }] : [];
    });
  });

const childrenOf = ([, , ...children]: ElementNode): Node[] =>
  children.filter((one) => isElement(one) || (typeof one === "string" && !!one.trim()));

export const PressNodes = { childrenOf, isElement, isNamed, itemsOf, paragraphsOf };
