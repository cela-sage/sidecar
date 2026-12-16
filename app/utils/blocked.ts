// Auto mode names its category in square brackets and title case, which a line reads in sentence case, keeping a word in capitals such as PII.
const categoryOf = (reason: string): string =>
  reason
    .replace(/[[\]]/g, "")
    .trim()
    .split(/\s+/)
    .map((word, at) => (at && /^[A-Z][a-z]+$/.test(word) ? word.toLowerCase() : word))
    .join(" ");

export const Blocked = { categoryOf };
