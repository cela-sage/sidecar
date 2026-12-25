interface Price {
  input: number;
  output: number;
  read: number;
}

export interface Billed {
  model: unknown;
  isFast: boolean;
  input: number;
  writtenShort: number;
  writtenLong: number;
  read: number;
  output: number;
}

const MILLION = 1_000_000;
const WRITE_SHORT = 1.25;
const WRITE_LONG = 2;
const FAST = 2;

const LIST: Record<string, Price> = {
  "claude-fable-5-2": { input: 8, output: 40, read: 0.2 },
  "claude-mythos-5-2": { input: 8, output: 40, read: 0.2 },
  "claude-fable-5-1": { input: 10, output: 50, read: 0.25 },
  "claude-mythos-5-1": { input: 10, output: 50, read: 0.25 },
  "claude-fable-5": { input: 10, output: 50, read: 1 },
  "claude-opus-5-6": { input: 4, output: 20, read: 0.2 },
  "claude-opus-5-5": { input: 4, output: 20, read: 0.2 },
  "claude-opus-5": { input: 5, output: 25, read: 0.5 },
  "claude-opus-4-8": { input: 5, output: 25, read: 0.5 },
  "claude-opus-4-7": { input: 5, output: 25, read: 0.5 },
  "claude-opus-4-6": { input: 5, output: 25, read: 0.5 },
  "claude-opus-4-5": { input: 5, output: 25, read: 0.5 },
  "claude-sonnet-5-6": { input: 2, output: 10, read: 0.1 },
  "claude-sonnet-5-5": { input: 2, output: 10, read: 0.1 },
  "claude-sonnet-5": { input: 2, output: 10, read: 0.2 },
  "claude-sonnet-4-6": { input: 3, output: 15, read: 0.3 },
  "claude-sonnet-4-5": { input: 3, output: 15, read: 0.3 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5, read: 0.01 },
  "claude-haiku-4-5": { input: 1, output: 5, read: 0.1 },
};

// A model newer than this list costs what its family's newest does until the list learns it.
const NEWEST: Record<string, string> = {
  fable: "claude-fable-5-2",
  mythos: "claude-mythos-5-2",
  opus: "claude-opus-5-6",
  sonnet: "claude-sonnet-5-6",
  haiku: "claude-haiku-5-5",
};

const nameOf = (model: unknown): string | undefined =>
  typeof model === "string" ? model.replace(/-\d{8}$/, "") : undefined;

const standInFor = (model: unknown): string | undefined => {
  const name = nameOf(model);
  if (!name || LIST[name]) return undefined;
  const family = /fable|mythos|opus|sonnet|haiku/.exec(name)?.[0];
  return family ? NEWEST[family] : undefined;
};

const priceOf = (model: unknown): Price | undefined => LIST[nameOf(model) ?? ""] ?? LIST[standInFor(model) ?? ""];

const perOutput = (model: unknown, isFast: boolean): number =>
  ((priceOf(model)?.output ?? 0) * (isFast ? FAST : 1)) / MILLION;

const usdOf = ({ model, isFast, input, writtenShort, writtenLong, read, output }: Billed): number => {
  const price = priceOf(model);
  if (!price) return 0;
  const inputs = (input + writtenShort * WRITE_SHORT + writtenLong * WRITE_LONG) * price.input + read * price.read;
  return (inputs * (isFast ? FAST : 1)) / MILLION + output * perOutput(model, isFast);
};

export const Prices = { perOutput, standInFor, usdOf };
