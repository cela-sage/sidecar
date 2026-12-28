import { PressParts } from "../../server/utils/markdown/parts.ts";
import { MarkdownTree } from "../../shared/utils/markdown/index.ts";
import type { Check } from "./measure.ts";
import type { Texted } from "./moment.ts";

const parse = MarkdownTree.parser({ surface: "chat" });

const wrongIn = async ({ text = "" }: Texted): Promise<string[]> => {
  const { nodes } = await parse(text);
  return PressParts.wrongIn({
    isKnown: () => true,
    nodes: MarkdownTree.check(nodes, { gate: true, writer: "PL" }),
    text,
  });
};

const read = async (texted: Texted[]): Promise<Check[]> => {
  const [miss] = (await Promise.all(texted.map(wrongIn))).flat();
  return [{ rule: "Sidecar can draw every part of it", ...(miss ? { miss } : {}) }];
};

export const Parts = { read };
