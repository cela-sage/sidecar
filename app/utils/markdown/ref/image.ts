import type { Node } from "comark";
import { PastedImages } from "../../../../shared/utils/pasted-images.ts";
import { ProseWords } from "./words.ts";

const VERBATIM = new Set(["code", "pre"]);

const split = (text: string, images: string[]): Node[] =>
  PastedImages.partsOf(text).map((part): Node => {
    if (part.kind === "text") return part.text;
    const path = images.find((one) => PastedImages.numberOf(one) === part.number);
    return ["image-ref", { number: part.number, ...filled({ path }) }];
  });

const withRefs = (nodes: Node[], images: string[]): Node[] =>
  ProseWords.mark(nodes, { split: (text) => split(text, images), verbatim: VERBATIM });

export const ImageRefs = { withRefs };
