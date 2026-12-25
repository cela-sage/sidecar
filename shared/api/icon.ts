import type { IconDrawing } from "../../server/utils/icon/draw.ts";
import type z from "zod";
import { lines, type Lines, type Streaming } from "./request.ts";

export type IconAsked = z.input<typeof IconDrawing.Asked>;

export const icon = {
  draw: (options: Streaming<IconAsked>): Promise<Lines> => lines("/api/icons/draw", options),
};
