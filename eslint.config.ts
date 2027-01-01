import type { Linter } from "eslint";

import withNuxt from "./.nuxt/eslint.config.mjs";
import { Rules } from "./tools/lint/rules.ts";
import { Standards } from "./tools/lint/standards.ts";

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
    plugins: { sidecar: { rules: Rules } },
    rules: {
      "func-style": ["error", "expression"],
      "prefer-arrow-callback": "error",
      "no-inline-comments": ["error", { ignorePattern: "external contract|@vite-ignore|[#@]__PURE__" }],
      "sidecar/comment-in-body": "error",
      "sidecar/terse-comment": "error",
      "max-lines": ["error", { max: 300 }],
      "sidecar/max-params": "error",
      "no-else-return": ["error", { allowElseIf: false }],
      "no-lonely-if": "error",
      "no-nested-ternary": "error",
      "no-restricted-syntax": ["error", ...Standards.syntax, ...Standards.gitRuns],
      "sidecar/no-null": "error",
      "sidecar/no-absence-comparison": "error",
      "@typescript-eslint/consistent-type-assertions": ["error", { assertionStyle: "never" }],
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/explicit-module-boundary-types": "error",
      "@typescript-eslint/consistent-type-definitions": ["error", "interface"],
      "sidecar/kebab-case-file": "error",
      "vue/html-button-has-type": "error",
      "no-restricted-imports": ["error", { ...Standards.imports, patterns: [Standards.programs] }],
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
    rules: {
      "no-restricted-syntax": ["error", ...Standards.syntax, ...Standards.looseFetches, Standards.bareCall],
    },
  },
  {
    files: ["desktop/src/**", "shared/**"],
    rules: {
      "no-restricted-syntax": ["error", ...Standards.syntax, ...Standards.gitRuns, ...Standards.looseFetches],
    },
  },
  {
    files: ["lib/web/page/**"],
    ignores: ["lib/web/page/blocks.ts"],
    rules: {
      "no-restricted-syntax": ["error", ...Standards.syntax, ...Standards.gitRuns, ...Standards.pageReads],
    },
  },
  { files: ["cli/**", "tools/**"], rules: { "no-console": "off" } },
  { files: ["shared/utils/when.ts"], rules: { "no-restricted-syntax": "off" } },
  { files: ["lib/git.ts"], rules: { "no-restricted-syntax": ["error", ...Standards.syntax] } },
  { files: ["app/stores/saved.ts", "lib/command.ts"], rules: { "no-restricted-imports": "off" } },
  {
    files: [
      "lib/{claude,disk,git,github,keychain,mac-app,mode,processes}.ts",
      "server/utils/{claude/{curl,installer,origin/homebrew},desktop,git/step,notebook/python,notice/mac,usage/spend/filler,version/repo}.ts",
      "tools/**",
    ],
    rules: { "no-restricted-imports": ["error", Standards.imports] },
  },
  // GitHub runs the mod's check before any install, so its files import no package, and Env needs zod.
  {
    files: ["lib/env.ts", "tests/**", "tools/mod/validate.ts"],
    rules: { "no-restricted-properties": "off" },
  },
  // Past an import the engine follows $ only into a function declaration, and pnpm check runs its validate.
  { files: ["hooks/**"], rules: { "func-style": "off" } },
).onResolved(warningsAsErrors);
