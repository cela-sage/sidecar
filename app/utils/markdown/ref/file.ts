import type { ElementNode, Node } from "comark";
import { Spans, type Span } from "../../../../shared/utils/spans.ts";
import { ProseWords } from "./words.ts";

export interface FileRef extends Span {
  path: string;
}

const EXTENSION = String.raw`\.[A-Za-z][A-Za-z0-9]{0,7}`;
const SEGMENT = String.raw`[\w.@+-]+`;
const BARE = new RegExp(String.raw`(?<![\w/:.~-])~?\/(?:${SEGMENT}\/)*${SEGMENT}${EXTENSION}(?![\w/-])`, "g");
const CODE = new RegExp(String.raw`^(?:~\/|\.{1,2}\/|\/)?(?:${SEGMENT}\/)*${SEGMENT}${EXTENSION}$`);
const KNOWN =
  /\.(?:md|mdx|html?|tsx?|jsx?|mjs|cjs|vue|json|ya?ml|toml|sh|zsh|py|txt|css|lock|png|jpe?g|gif|svg|webp|pdf|csv|log|go|rs|rb|php|swift|kts?|java|[ch]pp|cs|scala|dart|lua|exs?|erl|hs|jl|zig|sol|nix|svelte|astro|s[ac]ss|less|jsonc|sql|prisma|graphql|proto|xml|tf|ini|tex|ps1|pem|docx?|xlsx?|pptx?|fig|mp[34]|mov|webm|wav|zip)$/i;
const HOME = /^\/Users\/[^/]+/;
const VERBATIM = new Set(["a", "code", "pre", "line-ref", "media-ref", "media-set", "tag"]);

// A name with no folder reads as a file only when its extension is one, since `config.ts` is a file and `user.name` is not.
const pathOf = (code: string): string | undefined =>
  CODE.test(code) && (code.includes("/") || KNOWN.test(code)) ? code : undefined;

const of = (text: string): FileRef[] => Spans.of(text, BARE).map(({ hit, ...span }) => ({ ...span, path: hit[0] }));

// The home folder is read off the working directory the way `homePath` does, since the page is not told it.
const absolute = ({ path, cwd }: { path: string; cwd?: string }): string | undefined => {
  if (path.startsWith("/")) return path;
  if (path.startsWith("~/")) {
    const home = cwd?.match(HOME)?.[0];
    return home && `${home}${path.slice(1)}`;
  }
  return cwd && decodeURIComponent(new URL(path, `file://${cwd}/`).pathname);
};

const split = (text: string): Node[] =>
  Spans.cut({
    text,
    spans: of(text),
    partOf: ({ path }): Node => ["tag", { file: path }, path],
    wordsOf: (words) => words,
  });

const inCode = (node: ElementNode): Node | undefined => {
  const path = node[0] === "code" && pathOf(ProseWords.onlyText(node) ?? "");
  return path ? ["tag", { file: path }, node] : undefined;
};

const withRefs = (nodes: Node[]): Node[] => ProseWords.mark(nodes, { split, verbatim: VERBATIM, whole: inCode });

export const FileRefs = { absolute, of, withRefs };
