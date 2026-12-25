import { sumBy } from "es-toolkit";
import { Json } from "../../../../lib/json.ts";
import { isObject } from "../../../../lib/text.ts";
import { filled } from "../../../../shared/utils/filled.ts";
import { Prices } from "../../usage/price.ts";

export interface Figures {
  output: number;
  newInput: number;
  cacheReads: number;
  usd: number;
  pricedAs?: string;
}

export interface Use extends Figures {
  chars: number;
  perOutput: number;
}

interface MessageUse {
  id: string;
  use: Use;
  stop?: string;
}

const count = (value: unknown): number => Json.number(value) ?? 0;

const charsOf = (content: unknown): number =>
  sumBy(Array.isArray(content) ? content.filter(isObject) : [], (part) => {
    if (part.type === "text") return String(part.text ?? "").length;
    if (part.type === "thinking") return String(part.thinking ?? "").length;
    return part.type === "tool_use" ? JSON.stringify(part.input ?? {}).length : 0;
  });

const of = (entry: Record<string, unknown>): MessageUse | undefined => {
  if (entry.type !== "assistant" || !isObject(entry.message)) return undefined;
  const { id, model, usage, content, stop_reason: stop } = entry.message;
  if (typeof id !== "string" || !isObject(usage)) return undefined;
  const isFast = usage.speed === "fast";
  const input = count(usage.input_tokens);
  const output = count(usage.output_tokens);
  const read = count(usage.cache_read_input_tokens);
  const written = count(usage.cache_creation_input_tokens);
  const writtenLong = count(Json.record(usage.cache_creation)?.ephemeral_1h_input_tokens);
  return {
    id,
    ...(typeof stop === "string" ? { stop } : {}),
    use: {
      output,
      newInput: input + written,
      cacheReads: read,
      chars: charsOf(content),
      ...filled({ pricedAs: Prices.standInFor(model) }),
      perOutput: Prices.perOutput(model, isFast),
      usd: Prices.usdOf({ model, isFast, input, writtenShort: written - writtenLong, writtenLong, read, output }),
    },
  };
};

// A message's rows repeat its usage, one row per block, so it counts once at its largest.
const merged = (held: Use | undefined, use: Use): Use =>
  held
    ? {
        output: Math.max(held.output, use.output),
        newInput: Math.max(held.newInput, use.newInput),
        cacheReads: Math.max(held.cacheReads, use.cacheReads),
        chars: held.chars + use.chars,
        ...filled({ pricedAs: use.pricedAs }),
        perOutput: use.perOutput,
        usd: Math.max(held.usd, use.usd),
      }
    : use;

const add = (uses: Map<string, Use>, { id, use }: MessageUse): void => void uses.set(id, merged(uses.get(id), use));

const total = (uses: Map<string, Use>): Figures => {
  const all = [...uses.values()];
  return {
    output: sumBy(all, (one) => one.output),
    newInput: sumBy(all, (one) => one.newInput),
    cacheReads: sumBy(all, (one) => one.cacheReads),
    usd: sumBy(all, (one) => one.usd),
    ...filled({ pricedAs: all.find((one) => one.pricedAs)?.pricedAs }),
  };
};

/** What the messages of a transcript used: tokens, and the dollars they stand for. */
export const Uses = { add, of, total };
