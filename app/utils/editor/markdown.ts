import type {
  JSONContent,
  MarkdownLexerConfiguration,
  MarkdownParseHelpers,
  MarkdownToken,
  MarkdownTokenizer,
} from "@tiptap/core";

export type Read = (src: string, lexer: MarkdownLexerConfiguration) => MarkdownToken | undefined;

const reading =
  (read: Read): MarkdownTokenizer["tokenize"] =>
  (...[src, , lexer]) =>
    read(src, lexer);

const blocksOf = ({ tokens = [] }: MarkdownToken, helpers: MarkdownParseHelpers): JSONContent[] => {
  const blocks = helpers.parseChildren(tokens);
  return blocks.length ? blocks : [helpers.createNode("paragraph")];
};

export const EditorMarkdown = { blocksOf, reading };
