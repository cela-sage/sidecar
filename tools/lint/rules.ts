import { basename } from "node:path";
import type { AST, Rule, SourceCode } from "eslint";

type EsNode = ReturnType<SourceCode["getAncestors"]>[number];
type EsDefault = Extract<EsNode, { type: "ExportDefaultDeclaration" }>["declaration"];
type EsComment = ReturnType<SourceCode["getAllComments"]>[number];

interface Located {
  loc?: AST.SourceLocation | null; // external contract: ESTree
}

interface Operand {
  type: string;
  name?: string;
  raw?: string;
  value?: unknown;
  operator?: string;
}

const isPragma = (text: string): boolean => /^\s*(eslint[- ]|@ts-|global |[#@]__PURE__|@vite-ignore)/.test(text);

const markedLines = (sourceCode: SourceCode): Set<number> =>
  new Set(
    sourceCode
      .getAllComments()
      .filter((comment) => comment.value.includes("external contract"))
      .flatMap((comment) => (comment.loc ? [comment.loc.start.line] : [])),
  );

const isEquality = (node: Operand | undefined): boolean =>
  node?.type === "BinaryExpression" && ["==", "===", "!=", "!=="].includes(node.operator ?? "");

const isAbsence = (node: Operand, other: Operand): boolean =>
  (node.type === "Identifier" && node.name === "undefined") ||
  (node.type === "Literal" && node.raw === "null") ||
  (node.type === "Literal" && node.value === "undefined" && other.operator === "typeof");

const isFunction = (node: EsNode): node is Extract<EsNode, { params: unknown }> =>
  node.type === "FunctionDeclaration" || node.type === "FunctionExpression" || node.type === "ArrowFunctionExpression";

const bodyRange = (node: EsNode): [number, number] | undefined => (isFunction(node) ? node.body.range : undefined);

const declaresFunction = (node?: EsNode | EsDefault): boolean => {
  if (!node) return false;
  if (node.type === "ExportNamedDeclaration" || node.type === "ExportDefaultDeclaration") {
    return declaresFunction(node.declaration ?? undefined);
  }
  if (node.type === "VariableDeclaration") {
    return node.declarations.every(
      ({ init }) => init?.type === "ArrowFunctionExpression" || init?.type === "FunctionExpression",
    );
  }
  return node.type === "FunctionDeclaration";
};

const nodesAfter = (sourceCode: SourceCode, comment: EsComment): EsNode[] => {
  const token = sourceCode.getTokenAfter(comment);
  if (!token) return [];
  const [start] = token.range;
  const node = sourceCode.getNodeByRangeIndex(start);
  if (!node) return [];
  return [...sourceCode.getAncestors(node), node].filter(
    ({ range, type }) => type !== "Program" && range?.[0] === start,
  );
};

const leadsFunction = (sourceCode: SourceCode, comment: EsComment): boolean =>
  declaresFunction(nodesAfter(sourceCode, comment)[0]);

const commentInBody: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: { inBody: "A why sits above the function, never on a line inside its body." },
  },
  create: (context) => ({
    Program: () => {
      const { sourceCode } = context;
      for (const comment of sourceCode.getAllComments()) {
        if (!comment.range || !comment.loc || isPragma(comment.value)) continue;
        const before = sourceCode.lines[comment.loc.start.line - 1]?.slice(0, comment.loc.start.column) ?? "";
        if (before.trim()) continue;
        const [start, end] = comment.range;
        const node = sourceCode.getNodeByRangeIndex(start);
        if (!node) continue;
        const inBody = [node, ...sourceCode.getAncestors(node)].some((ancestor) => {
          const range = bodyRange(ancestor);
          return !!range && range[0] < start && end < range[1];
        });
        if (inBody && !leadsFunction(sourceCode, comment)) context.report({ loc: comment.loc, messageId: "inBody" });
      }
    },
  }),
};

const MAX_LINES = 2;
const MAX_WORDS = 28;
const FIELDS = new Set<string>(["TSPropertySignature", "TSMethodSignature", "PropertyDefinition"]);

interface Block {
  loc: AST.SourceLocation;
  last: EsComment;
  text: string;
}

const blocksIn = (lines: string[], comments: EsComment[]): Block[] => {
  const blocks: Block[] = [];
  for (const comment of comments) {
    const { value, loc } = comment;
    const line = loc && lines[loc.start.line - 1];
    if (!line || isPragma(value) || line.startsWith("#!") || line.slice(0, loc.start.column).trim()) continue;
    const above = blocks.at(-1);
    if (above?.loc.end.line === loc.start.line - 1) {
      above.loc = { start: above.loc.start, end: loc.end };
      above.last = comment;
      above.text += `\n${value}`;
    } else blocks.push({ loc, last: comment, text: value });
  }
  return blocks;
};

const isLong = ({ loc, text }: Block): boolean =>
  loc.end.line - loc.start.line >= MAX_LINES ||
  text.split(/\s+/).filter((word) => /[^*/]/.test(word)).length > MAX_WORDS;

const isHeader = ({ ast, lines }: SourceCode, { loc }: Block): boolean => {
  const [first] = ast.body;
  if (!first?.loc) return true;
  const isAbove = loc.end.line < first.loc.start.line;
  return isAbove && (first.type === "ImportDeclaration" || !lines[loc.end.line]?.trim());
};

const terseComment: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: {
      header: "A file opens on code, never on a comment about the file.",
      field: "A field's name says what it holds, so a why goes above the type.",
      long: `A why fits in ${MAX_LINES} lines and ${MAX_WORDS} words.`,
    },
  },
  create: (context) => ({
    Program: () => {
      const { sourceCode } = context;
      const { lines } = sourceCode;
      const template: { comments: EsComment[] } | undefined = sourceCode.parserServices.getDocumentFragment?.();
      const script = blocksIn(lines, sourceCode.getAllComments());
      const report = (messageId: string, blocks: Block[]): void => {
        for (const { loc } of blocks) context.report({ loc, messageId });
      };
      report("long", [...blocksIn(lines, template?.comments ?? []), ...script].filter(isLong));
      report(
        "header",
        script.filter((block) => isHeader(sourceCode, block)),
      );
      report(
        "field",
        script.filter(({ last }) => nodesAfter(sourceCode, last).some(({ type }) => FIELDS.has(type))),
      );
    },
  }),
};

const noNull: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: { null: "undefined means no value, and null stays only on a line marked external contract." },
  },
  create: (context) => {
    const marked = markedLines(context.sourceCode);
    const check = (node: Located): void => {
      if (!node.loc || marked.has(node.loc.start.line)) return;
      context.report({ loc: node.loc, messageId: "null" });
    };
    return {
      Literal: (node) => {
        if (node.raw === "null" && !isEquality(node.parent)) check(node);
      },
      TSNullKeyword: check,
    };
  },
};

const noAbsenceComparison: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: { compare: "Test absence with !value, never by comparing to undefined or null." },
  },
  create: (context) => {
    const marked = markedLines(context.sourceCode);
    return {
      BinaryExpression: (node) => {
        if (!isEquality(node) || !node.loc || marked.has(node.loc.start.line)) return;
        if (isAbsence(node.left, node.right) || isAbsence(node.right, node.left)) {
          context.report({ node, messageId: "compare" });
        }
      },
    };
  },
};

const maxParams: Rule.RuleModule = {
  meta: {
    type: "suggestion",
    schema: [],
    messages: { params: "Three or more positional parameters take one destructured options object instead." },
  },
  create: (context) => ({
    ":function": (node: Rule.Node) => {
      const { parent } = node;
      const callback =
        (parent?.type === "CallExpression" || parent?.type === "NewExpression") && parent.callee !== node;
      if (isFunction(node) && node.params.length > 2 && !callback) context.report({ node, messageId: "params" });
    },
  }),
};

const kebabCaseFile: Rule.RuleModule = {
  meta: { type: "suggestion", schema: [], messages: { name: "Files are kebab-case or one word." } },
  create: (context) => ({
    Program: (node) => {
      const name = basename(context.filename)
        .replace(/(\.d)?\.([cm]?[jt]sx?|vue)$/, "")
        .replaceAll(/\[(\.\.\.)?[A-Za-z0-9]+\]/g, "param");
      if (!name.split(".").every((part) => /^[a-z0-9]+(-[a-z0-9]+)*$/.test(part))) {
        context.report({ node, messageId: "name" });
      }
    },
  }),
};

export const Rules = {
  "comment-in-body": commentInBody,
  "kebab-case-file": kebabCaseFile,
  "max-params": maxParams,
  "no-absence-comparison": noAbsenceComparison,
  "no-null": noNull,
  "terse-comment": terseComment,
};
