const FORM = /^(?:[A-Z]\w*|mcp__[\w-]+)(?:\(.*\))?$/s;

const problemOf = (rule: string): string | undefined => {
  if (rule.includes("(") && !rule.endsWith(")")) return "Close the bracket, as in Bash(git push:*).";
  return FORM.test(rule) ? undefined : "Start with the tool, as in Bash(git push:*).";
};

export const RuleSyntax = { problemOf };
