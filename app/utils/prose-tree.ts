import { createMarkdownParser } from "comark";
import taskList from "comark/plugins/task-list";
import type { MarkdownDocument, Node } from "comark";
import type { ArtifactMeta } from "~~/shared/types/artifact";

type Element = Exclude<Node, string>;

const parser = createMarkdownParser({
  // Turns arrive whole over SSE; autoClose only mangles multi-line emphasis into a stray `**`.
  autoClose: false,
  plugins: [taskList()],
  // No html plugin: turn text is untrusted and its XML wrappers must stay literal.
  registerDefaultPlugins: false,
});

const PROBE = "sidecar:open-fence";
const DRAWN = new Set<unknown>(["html", "mermaid", "svg"]);
// A fence is matched first so an <svg> written inside one stays its text, and one left open runs to the end.
const SVG_OR_FENCE =
  /(?<=^|\n) {0,3}(`{3,}|~{3,})[^\n]*[\s\S]*?(?:\n {0,3}\1[`~]*[ \t]*(?=\n|$)|$)|(?<=^|\n[ \t]*\n) {0,3}(<svg[\s>][\s\S]*?<\/svg>)[ \t]*(?=\n[ \t]*\n|\n?$)/gi;

const fenceOf = (svg: string): string => {
  const ticks = "`".repeat(Math.max(2, ...(svg.match(/`+/g) ?? []).map((run) => run.length)) + 1);
  return `${ticks}svg\n${svg}\n${ticks}`;
};

// The parser keeps html literal, so a reply's own <svg> block becomes an svg fence, which draws as a picture.
const withSvgFences = (value: string): string =>
  value.replace(SVG_OR_FENCE, (block, _fence?: string, svg?: string) => (svg ? fenceOf(svg) : block));

const lastFenceOf = (nodes: Node[]): Element | undefined => {
  for (const node of nodes.toReversed()) {
    if (typeof node === "string") continue;
    if (node[0] === "pre") return node;
    const [, , ...children] = node;
    const inner = lastFenceOf(children);
    if (inner) return inner;
  }
  return undefined;
};

// comark hands back an unclosed fence just like a closed one, but only an open fence swallows what is written after it.
const parse = async (value: string): Promise<MarkdownDocument> => {
  const source = withSvgFences(value);
  const tree = await parser(source);
  const fence = lastFenceOf(tree.nodes);
  const language = fence?.[1].language;
  if (!fence || !DRAWN.has(language)) return tree;
  const probed = await parser(`${source}\n\n${PROBE}`);
  if (JSON.stringify(lastFenceOf(probed.nodes)).includes(PROBE)) fence[1].isOpen = true;
  return tree;
};

export interface Caption {
  path: string;
  lines?: [number, number];
  range: string;
}

// A fence names its file as ```ts [src/menu.ts:3-9], which comark hands over as filename, or bare after the language as meta.
const CAPTION = /^([^\s"'`=[\]{}]+?)(?::(\d+)(?:[-–](\d+))?)?$/;

const captionOf = ({ filename, meta }: { filename?: string; meta?: string }): Caption | undefined => {
  const [, path, from, to] = CAPTION.exec((filename ?? meta ?? "").trim()) ?? [];
  if (!path || !/[./]/.test(path)) return undefined;
  const lines: [number, number] | undefined = from ? [Number(from), Number(to || from)] : undefined;
  return { path, range: lines ? `:${lines[0]}–${lines[1]}` : "", ...(lines ? { lines } : {}) };
};

const pagesOf = (catalogue: ArtifactMeta[]): ArtifactMeta[] =>
  catalogue.filter((meta) => meta.kind === "page" && meta.format !== "media");

const isNamed = (meta: ArtifactMeta, name: string): boolean => {
  if (name.startsWith("~/")) return meta.path.endsWith(name.slice(1));
  if (name.includes("/")) return meta.path === name;
  return name === meta.slug || name === meta.path.split("/").pop();
};

const linesOf = (children: Node[]): Node[][] => {
  let line: Node[] = [];
  const lines = [line];
  const next = (first?: Node): void => {
    line = first ? [first] : [];
    lines.push(line);
  };
  for (const child of children) {
    if (typeof child !== "string") {
      if (child[0] === "br") next();
      else line.push(child);
      continue;
    }
    const [head, ...rest] = child.split("\n");
    if (head) line.push(head);
    for (const part of rest) next(part);
  }
  return lines;
};

// Linkify reads a bare `plan.md` as a link to http://plan.md, so a link is tried by its text and then its target.
const namesOf = (line: Node[]): string[] => {
  const [only, ...rest] = line.filter((node) => typeof node !== "string" || node.trim());
  if (!only || rest.length) return [];
  if (typeof only === "string") return [only.trim()];
  const [tag, attrs, text] = only;
  if (tag === "code") return typeof text === "string" ? [text] : [];
  if (tag !== "a") return [];
  return [text, attrs.href].filter((name) => typeof name === "string");
};

const pageOn = (line: Node[], pages: ArtifactMeta[]): ArtifactMeta | undefined => {
  const names = namesOf(line);
  return pages.find((meta) => names.some((name) => isNamed(meta, name)));
};

const joined = (lines: Node[][]): Node[] => lines.flatMap((line, at) => (at ? ["\n", ...line] : line));

// Only a paragraph's own line frames, so a path in a sentence or a bullet stays a link and the model chooses by where it puts it.
const withPages = (nodes: Node[], pages: ArtifactMeta[]): Node[] =>
  nodes.flatMap((node): Node[] => {
    if (!pages.length || typeof node === "string" || node[0] !== "p") return [node];
    const [, , ...children] = node;
    const lines = linesOf(children);
    if (!lines.some((line) => pageOn(line, pages))) return [node];
    const out: Node[] = [];
    let plain: Node[][] = [];
    const flush = (): void => {
      if (plain.length) out.push(["p", node[1], ...joined(plain)]);
      plain = [];
    };
    for (const line of lines) {
      const page = pageOn(line, pages);
      if (!page) {
        plain.push(line);
        continue;
      }
      flush();
      out.push(["p", node[1], ...line], ["page-frame", { slug: page.slug }]);
    }
    flush();
    return out;
  });

export const ProseTree = { captionOf, pagesOf, parse, withPages };
