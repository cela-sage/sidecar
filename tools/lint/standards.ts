const PROGRAM = "Ask the program's own module: Git, Host for Claude Code, Processes, Disk or Mac.";

const imports = {
  paths: [
    { name: "node:child_process", importNames: ["execFile", "exec"], message: PROGRAM },
    {
      name: "@vueuse/core",
      importNames: ["useLocalStorage", "useSessionStorage", "useStorage"],
      message: "What this window remembers is a field of $saved, in app/stores/saved.ts.",
    },
  ],
};

const programs = { regex: "/command\\.ts$", importNames: ["Command"], message: PROGRAM };

const gitRuns = [
  {
    selector: "CallExpression[callee.name=/^(exec|spawn)/] > Literal.arguments:first-child[value='git']",
    message: "Ask git through Git, in lib/git.ts.",
  },
];

const syntax = [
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

const pageReads = [
  {
    selector: "CallExpression[callee.name='getComputedStyle'], CallExpression[callee.property.name='getComputedStyle']",
    message: "Read a page's style with styleOf, in lib/web/page/blocks.ts, or Chromium can end the page.",
  },
  {
    selector: "CallExpression[callee.property.name='checkVisibility']",
    message: "Ask whether a page shows it with isShown, in lib/web/page/blocks.ts, or Chromium can end the page.",
  },
];

export const Standards = { bareCall, gitRuns, imports, looseFetches, pageReads, programs, syntax };
