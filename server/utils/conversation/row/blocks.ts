import { Json } from "../../../../lib/json.ts";
import { isObject } from "../../../../lib/text.ts";

type Entry = Record<string, unknown>;

const contentOf = ({ message }: Entry): unknown => Json.record(message)?.content;

const of = (entry: Entry): Entry[] => {
  const content = contentOf(entry);
  return Array.isArray(content) ? content.filter((one): one is Entry => isObject(one)) : [];
};

const textOf = (content: unknown): string => {
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.flatMap((part) => (isObject(part) && typeof part.text === "string" ? [part.text] : [])).join("\n");
};

export const Blocks = { contentOf, of, textOf };
