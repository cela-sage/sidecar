import z from "zod";

export const SuggestionRating = z.enum(["safe", "caution", "danger"]);
export type SuggestionRating = z.infer<typeof SuggestionRating>;

export interface Suggestion {
  command: string;
  effect: string;
  rating: SuggestionRating;
  runs: boolean;
}
