interface SizedRule {
  name: string;
  text: string;
}

// Past 10,000 characters Claude Code gives the model a path and the first 2,000.
const MAX_CHARS = 9500;

const chars = (count: number): string => count.toLocaleString("en-US");

const missOf = ({ name, text }: SizedRule): string | undefined =>
  text.length > MAX_CHARS
    ? `${name}'s rules have ${chars(text.length)} characters, and a rule holds ${chars(MAX_CHARS)}.`
    : undefined;

export const RuleSize = { MAX_CHARS, missOf };
