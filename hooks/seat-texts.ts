import { Json } from "../lib/json";

export interface SeatTexts {
  texts: string[];
  seen: unknown;
  hasTools: boolean;
}

const isText = (value: unknown): value is string => typeof value === "string";

const isAnyTool = (seen: unknown): boolean =>
  Array.isArray(seen) && seen.some((one) => Json.text(Json.record(one)?.kind)?.startsWith("tool-"));

export const seatTextsOf = (value: unknown): SeatTexts | undefined =>
  !!value && typeof value === "object" && "texts" in value && Array.isArray(value.texts) && "seen" in value
    ? { texts: value.texts.filter(isText), seen: value.seen, hasTools: isAnyTool(value.seen) }
    : undefined;
