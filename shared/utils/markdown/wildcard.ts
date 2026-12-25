import type { MarkdownExit, Token } from "markdown-exit";

const WILD = /^[./:]+$/;

const written = (token: Token): void => {
  Object.assign(token, { content: token.markup, nesting: 0, tag: "", type: "text" });
};

// Stars around nothing but dots stress no word, so the `*.*` of a grant or a pattern stays as it was written.
export const keepWildcards = (md: MarkdownExit): void => {
  md.core.ruler.push("ink_wildcards", ({ tokens }) => {
    for (const children of tokens.map((one) => one.children ?? []))
      for (const [at, open] of children.entries()) {
        const [inside, close] = children.slice(at + 1);
        const isWild = inside?.type === "text" && WILD.test(inside.content) && close?.nesting === -1;
        if (!isWild || open.nesting !== 1 || !/^(?:em|strong)_/.test(open.type)) continue;
        written(open);
        written(close);
      }
  });
};
