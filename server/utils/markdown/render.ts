import type { ArtifactTask } from "../../../shared/types/workstream/state.ts";
import { FileKind } from "../../../shared/utils/file.ts";
import { Syntax } from "../../../shared/utils/highlight.ts";
import { MarkdownTree } from "../../../shared/utils/markdown/index.ts";
import { Uploads } from "../attachment/upload.ts";
import { Diagram } from "./diagram.ts";
import { isElement, soleChild, type MdNode } from "./node.ts";
import { Script } from "./script.ts";
import { Proposals, type Proposal } from "../../../shared/utils/edit/index.ts";
import { TaskPage } from "./workstream.ts";

interface Context {
  css: Set<string>;
  held: Map<string, Proposal>;
}

const parse = MarkdownTree.parser({ surface: "documents" });

const VOID = new Set(["area", "br", "col", "embed", "hr", "img", "input", "source", "track", "wbr"]);
const FRONT_MATTER = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/;

export const escapeHtml = (text: string): string =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// `$` is the parser's bookkeeping, and a bound `:disabled="true"` is how a task box arrives.
const attrsOf = (props: Record<string, unknown>): string => {
  let out = "";
  for (const [key, value] of Object.entries(props)) {
    const bound = key.startsWith(":");
    const name = bound ? key.slice(1) : key;
    if (key === "$" || value === false || (bound && value === "false") || Script.runs(name, value)) continue;
    if (value === true || (bound && value === "true")) out += ` ${name}`;
    else if (typeof value === "string" || typeof value === "number") out += ` ${name}="${escapeHtml(String(value))}"`;
    else if (Array.isArray(value)) out += ` ${name}="${escapeHtml(value.join(" "))}"`;
  }
  return out;
};

// A fence's own child holds its raw text once, so highlighting it here beats reaching back in from `code`.
const fenceOf = (
  node: MdNode,
): { pre: Record<string, unknown>; code: Record<string, unknown>; lang: string; text: string } | undefined => {
  if (typeof node === "string") return undefined;
  const [tag, pre, child] = node;
  if (tag !== "pre" || typeof pre.language !== "string" || typeof child === "string" || !child) return undefined;
  const [codeTag, code, text] = child;
  return codeTag === "code" && typeof text === "string" ? { pre, code, lang: pre.language, text } : undefined;
};

// A review's original is frozen, so front matter that is not valid YAML must still draw the body.
const nodesOf = async (markdown: string): Promise<MdNode[]> => {
  const tree = await parse(markdown).catch(() => parse(markdown.replace(FRONT_MATTER, "")));
  return MarkdownTree.check(tree.nodes);
};

const heldOf = (node: MdNode, held: Map<string, Proposal>): Proposal | undefined => {
  if (!isElement(node) || node[0] !== "p") return undefined;
  const text = soleChild(node);
  return typeof text === "string" ? held.get(text) : undefined;
};

const mediaBodyOf = (attrs: Record<string, unknown>, src: string): string => {
  const kind = FileKind.of(src);
  if (kind === "video") return `<video controls playsinline preload="metadata" src="${escapeHtml(src)}"></video>`;
  if (kind === "audio") return `<audio controls preload="metadata" src="${escapeHtml(src)}"></audio>`;
  return `<img${attrsOf(attrs)}>`;
};

const pastedOf = (node: MdNode): string | undefined => {
  if (!isElement(node) || node[0] !== "p") return undefined;
  const img = soleChild(node);
  if (!img || !isElement(img) || img[0] !== "img") return undefined;
  const { alt, src } = img[1];
  if (typeof src !== "string" || !Uploads.isLink(src)) return undefined;
  const label = escapeHtml(typeof alt === "string" ? alt : "");
  const name = escapeHtml(src.split("/").at(-1) ?? "");
  return `<figure class="pasted">${mediaBodyOf(img[1], src)}<figcaption><span>${label}</span><span class="name">${name}</span><a class="preview" href="${escapeHtml(src)}" target="_blank" rel="noopener">Preview</a></figcaption></figure>`;
};

const htmlOf = async (node: MdNode, ctx: Context): Promise<string> => {
  if (typeof node === "string") return escapeHtml(node);
  const proposal = heldOf(node, ctx.held);
  if (proposal) return proposalOf(proposal, ctx);
  const written = node[0] === MarkdownTree.WRITTEN ? soleChild(node) : undefined;
  if (typeof written === "string") return `<pre class="written">${escapeHtml(written)}</pre>`;
  const pasted = pastedOf(node);
  if (pasted) return pasted;
  const fence = fenceOf(node);
  const diagram = fence?.lang === "mermaid" ? await Diagram.block(fence.text, ctx.css) : undefined;
  if (diagram) return diagram;
  if (fence)
    return `<pre${attrsOf(fence.pre)}><code${attrsOf(fence.code)}>${await Syntax.code(fence.text, fence.lang)}</code></pre>`;
  const [tag, props, ...children] = node;
  if (!tag || Script.isTag(tag)) return "";
  const open = `<${tag}${attrsOf(props)}>`;
  if (VOID.has(tag)) return open;
  return `${open}${(await Promise.all(children.map((child) => htmlOf(child, ctx)))).join("")}</${tag}>`;
};

const partsOf = async (markdown: string, ctx: Context): Promise<string> =>
  (await Promise.all((await nodesOf(markdown)).map((node) => htmlOf(node, ctx)))).join("");

const proposalOf = async ({ id, next, old }: Proposal, ctx: Context): Promise<string> =>
  `<del data-sc-edit="${id}">${await partsOf(old, ctx)}</del><ins data-sc-edit="${id}">${await partsOf(next, ctx)}</ins>`;

// Last rather than first, where `.page > * + *` would push the opening section down.
const withStyle = (html: string, css: Set<string>): string =>
  css.size ? `${html}\n<style>${[...css].join("\n")}</style>` : html;

// Each h1 or h2 opens a section, which is the host the read view takes a comment's label from.
const sectionsOf = async (nodes: MdNode[], ctx: Context): Promise<string> => {
  const sections: string[][] = [];
  for (const node of nodes) {
    const html = await htmlOf(node, ctx);
    if (!html.trim()) continue;
    const opens = typeof node !== "string" && (node[0] === "h1" || node[0] === "h2");
    if (opens || !sections.length) sections.push([]);
    sections.at(-1)?.push(html);
  }
  return withStyle(sections.map((parts) => `<section class="flow">${parts.join("")}</section>`).join("\n"), ctx.css);
};

export const bodyOf = async (markdown: string, task?: ArtifactTask): Promise<string> => {
  const { held, text } = Proposals.hold(markdown);
  const nodes = await nodesOf(text);
  return sectionsOf(task ? TaskPage.shape(nodes) : nodes, { css: new Set(), held });
};
