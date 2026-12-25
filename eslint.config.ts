import { basename } from "node:path";

import type { AST, Linter, Rule, SourceCode } from "eslint";

import withNuxt from "./.nuxt/eslint.config.mjs";

type EsNode = ReturnType<SourceCode["getAncestors"]>[number];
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

const declaresFunction = (node?: EsNode): boolean => {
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

const leadsFunction = (sourceCode: SourceCode, comment: EsComment): boolean => {
  const token = sourceCode.getTokenAfter(comment);
  if (!token) return false;
  const [start] = token.range;
  let node = sourceCode.getNodeByRangeIndex(start) ?? undefined;
  while (node?.parent && node.parent.type !== "Program" && node.parent.range?.[0] === start) node = node.parent;
  return declaresFunction(node);
};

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
      const callback = (parent.type === "CallExpression" || parent.type === "NewExpression") && parent.callee !== node;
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

const promote = (entry: Linter.RuleEntry): Linter.RuleEntry => {
  const [severity, ...options] = Array.isArray(entry) ? entry : [entry];
  return severity === "warn" || severity === 1 ? ["error", ...options] : entry;
};

// Bulk suppressions count only errors, so a warning would neither fail the gate nor be counted.
const warningsAsErrors = (configs: Linter.Config[]): Linter.Config[] =>
  configs.map((config) =>
    config.rules
      ? {
          ...config,
          rules: Object.fromEntries(Object.entries(config.rules).map(([id, entry]) => [id, entry && promote(entry)])),
        }
      : config,
  );

const restricted = [
  { selector: "CallExpression[callee.property.name='forEach']", message: "Use for...of over forEach." },
  { selector: "CallExpression[callee.property.name=/^reduce(Right)?$/]", message: "Use for...of over reduce." },
  { selector: "CallExpression[callee.property.name='then']", message: "Use await over .then." },
  { selector: "SwitchStatement", message: "Branch on a value through a Record keyed on it." },
  { selector: "TSEnumDeclaration", message: "Use a string union or an as const object." },
  { selector: "ExportAllDeclaration", message: "Export a curated list, never export *." },
  { selector: "CallExpression[callee.name='useState']", message: "Shared state is a Pinia store." },
  {
    selector: "CallExpression[callee.property.name=/^toLocale/] Property[key.name=/^(dateStyle|timeStyle|day|hour)$/]",
    message: "Say a time with When.",
  },
  {
    selector: "MemberExpression[object.name='Intl'][property.name='DateTimeFormat']",
    message: "Say a time with When.",
  },
];

const SERVER = "Ask the server through a function of api, which app/ hands to useApi, useApiBook or useAction.";

const looseFetches = [
  { selector: "CallExpression[callee.name=/^(fetch|useFetch|useLazyFetch)$/]", message: SERVER },
  {
    selector: "CallExpression[callee.object.name=/^(globalThis|window)$/][callee.property.name='fetch']",
    message: SERVER,
  },
  { selector: "NewExpression[callee.name='XMLHttpRequest']", message: SERVER },
  { selector: "Identifier[name='$fetch']", message: SERVER },
];

const bareCall = {
  selector:
    "CallExpression[callee.object.object.name='api']:not(CallExpression[callee.name=/^use(Api|ApiBook|Action)$/] *)",
  message: SERVER,
};

export default withNuxt(
  {
    ignores: [
      ".claude/",
      ".nuxt-check/",
      ".output*/",
      ".data/",
      ".claude-plugin/types/",
      "dist/",
      "desktop/dist/",
      "desktop/out/",
      "desktop/src/generated/",
    ],
  },
  {
    name: "sidecar/code-style",
    plugins: {
      sidecar: {
        rules: {
          "comment-in-body": commentInBody,
          "no-null": noNull,
          "no-absence-comparison": noAbsenceComparison,
          "max-params": maxParams,
          "kebab-case-file": kebabCaseFile,
        },
      },
    },
    rules: {
      "func-style": ["error", "expression"],
      "prefer-arrow-callback": "error",
      "no-inline-comments": ["error", { ignorePattern: "external contract|@vite-ignore|[#@]__PURE__" }],
      "sidecar/comment-in-body": "error",
      "max-lines": ["error", { max: 300 }],
      "sidecar/max-params": "error",
      "no-else-return": ["error", { allowElseIf: false }],
      "no-lonely-if": "error",
      "no-nested-ternary": "error",
      "no-restricted-syntax": ["error", ...restricted],
      "sidecar/no-null": "error",
      "sidecar/no-absence-comparison": "error",
      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/consistent-type-definitions": ["error", "interface"],
      "sidecar/kebab-case-file": "error",
      "vue/html-button-has-type": "error",
      "no-restricted-imports": [
        "error",
        {
          name: "node:child_process",
          importNames: ["execFile", "exec"],
          message: "Run a program to its end with Command.run, or Host.run for Claude Code's own.",
        },
        {
          name: "@vueuse/core",
          importNames: ["useLocalStorage", "useSessionStorage", "useStorage"],
          message: "What this window remembers is a field of $saved, in app/stores/saved.ts.",
        },
      ],
      "no-restricted-properties": [
        "error",
        { object: "process", property: "env", message: "Read it from Env, which names every variable in lib/env.ts." },
      ],
      "no-console": ["error", { allow: ["error", "warn", "info"] }],
      "no-control-regex": "off",
      "vue/multi-word-component-names": "off",
      "vue/require-default-prop": "off",
      "@typescript-eslint/no-namespace": "off",
      "vue/first-attribute-linebreak": "off",
      "vue/html-self-closing": "off",
    },
  },
  {
    files: ["app/**"],
    rules: { "no-restricted-syntax": ["error", ...restricted, ...looseFetches, bareCall] },
  },
  {
    files: ["desktop/src/**", "shared/**"],
    rules: { "no-restricted-syntax": ["error", ...restricted, ...looseFetches] },
  },
  { files: ["cli/**", "tools/**"], rules: { "no-console": "off" } },
  { files: ["shared/utils/when.ts"], rules: { "no-restricted-syntax": "off" } },
  { files: ["app/stores/saved.ts", "lib/command.ts"], rules: { "no-restricted-imports": "off" } },
  { files: ["lib/env.ts", "tools/migrations/**"], rules: { "no-restricted-properties": "off" } },
  // Past an import the engine follows $ only into a function declaration, and pnpm check runs its validate.
  { files: ["hooks/**"], rules: { "func-style": "off" } },
).onResolved(warningsAsErrors);
