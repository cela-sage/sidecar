export interface SeatTexts {
  texts: string[];
  seen: unknown;
}

export const isText = (value: unknown): value is string => typeof value === "string";

/** What Sidecar answers a conversation that asks what to read, with the marks to send back once it did. */
export const seatTextsOf = (value: unknown): SeatTexts | undefined =>
  !!value && typeof value === "object" && "texts" in value && Array.isArray(value.texts) && "seen" in value
    ? { texts: value.texts.filter(isText), seen: value.seen }
    : undefined;
