import type { ElementNode, Node } from "comark";
import { FileKind } from "../../../../shared/utils/file.ts";
import { ProseWords } from "./words.ts";

const BLOCKS = new Set(["p", "ul", "ol", "pre", "blockquote", "table", "h1", "h2", "h3", "h4", "h5", "h6"]);
const SKIPPED = new Set(["a", "pre", "tag"]);

const tagOf = (node: Node): string => (typeof node === "string" ? "" : (node[0] ?? ""));

const refOf = (node: ElementNode): { name: string; path: string } | undefined => {
  const [tag, { alt, src }] = node;
  const path = tag === "code" ? ProseWords.onlyText(node) : tag === "img" && typeof src === "string" && decodeURI(src);
  if (!path || !FileKind.isShown(path)) return undefined;
  return { name: typeof alt === "string" && alt ? alt : path, path };
};

const marked = (children: Node[], found: string[]): Node[] =>
  children.map((child): Node => {
    if (typeof child === "string") return child;
    const [tag, attrs, ...inner] = child;
    if (!tag || SKIPPED.has(tag)) return child;
    const ref = refOf([tag, attrs, ...inner]);
    if (!ref) return [tag, attrs, ...marked(inner, found)];
    if (!found.includes(ref.path)) found.push(ref.path);
    return ["media-ref", { path: ref.path }, ref.name];
  });

const setOf = (found: string[]): Node[] => (found.length ? [["media-set", { paths: found.join("\n") }]] : []);

const withMedia = (nodes: Node[]): Node[] =>
  nodes.flatMap((node): Node[] => {
    if (typeof node === "string") return [node];
    const [tag, attrs, ...children] = node;
    const found: string[] = [];
    if (!tag) return [node];
    if (tag === "p") return [[tag, attrs, ...marked(children, found)], ...setOf(found)];
    if (tag === "li") {
      const inner = children.flatMap((child) =>
        BLOCKS.has(tagOf(child)) ? withMedia([child]) : marked([child], found),
      );
      return [[tag, attrs, ...inner, ...setOf(found)]];
    }
    if (tag === "pre" || tag === "code") return [node];
    return [[tag, attrs, ...withMedia(children)]];
  });

/** A picture, a sound or a video named in the words, as a link alone where a bubble of its own shows it. */
const withRefs = (nodes: Node[]): Node[] => marked(nodes, []);

export const MediaRefs = { withMedia, withRefs };
