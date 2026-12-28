const NAMES = ["craft", "product", "part", "subject", "client", "stage"] as const;

export type SplitName = (typeof NAMES)[number];

const askOf = (split: SplitName): string => `Split it by ${split}`;

export const Splits = { NAMES, askOf };
