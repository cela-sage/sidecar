export interface SeatTexts {
  texts: string[];
  seen: unknown;
}

const isText = (value: unknown): value is string => typeof value === "string";

export const seatTextsOf = (value: unknown): SeatTexts | undefined =>
  !!value && typeof value === "object" && "texts" in value && Array.isArray(value.texts) && "seen" in value
    ? { texts: value.texts.filter(isText), seen: value.seen }
    : undefined;
