import z from "zod";

const Drawing = z.object({ id: z.string(), object: z.string(), wear: z.string() });

/** What a lead wears, and everything else that was drawn for its job. */
const Shape = z.object({ drawn: z.array(Drawing), worn: Drawing });

const Line = z.discriminatedUnion("kind", [
  z.object({ drawing: Drawing, id: z.string(), kind: z.literal("drawing") }),
  z.object({ id: z.string(), kind: z.literal("outfit"), outfit: Shape }),
  z.object({ failure: z.string(), id: z.string(), kind: z.literal("missed") }),
  z.object({ kind: z.literal("done") }),
  z.object({ failure: z.string(), kind: z.literal("failed") }),
]);

export type Drawing = z.infer<typeof Drawing>;
export type Outfit = z.infer<typeof Shape>;
/** What Sprout says of the leads it draws while a project is set up. */
export type OutfitLine = z.infer<typeof Line>;

export const Outfits = { Drawing, Line, Shape };
