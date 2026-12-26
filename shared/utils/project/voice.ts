import z from "zod";

const NAMES = ["real", "hype", "straight", "nerdy", "cheeky"] as const;

const LABELS: Record<(typeof NAMES)[number], string> = {
  cheeky: "Cheeky",
  hype: "Hype",
  nerdy: "Nerdy",
  real: "Real one",
  straight: "No fluff",
};

const Name = z.enum(NAMES);
const Text = z.string().trim().min(1).max(200);
const Label = z.string().trim().min(1).max(24);

const Picked = z.object({
  name: Name.or(z.literal("own")),
  /** What its lead texted in this voice, which shows how it sounds. */
  line: z.string().max(200).default(""),
  /** How the user asked for it, in their own words. */
  told: z.string().max(1200).optional(),
  /** What Claude named a voice the user described, such as Flirty. */
  label: Label.optional(),
});

const Line = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("texts"), name: z.string(), voice: Name, takes: z.record(Name, Text) }),
  z.object({ kind: z.literal("own"), name: z.string(), label: Label, text: Text }),
  z.object({ kind: z.literal("done") }),
  z.object({ kind: z.literal("failed"), failure: z.string() }),
]);

export type VoiceName = z.infer<typeof Name>;
/** How one lead texts: one of the five, or the user's own words for it. */
export type VoicePick = z.infer<typeof Picked>;
export type VoiceLine = z.infer<typeof Line>;

/** One of the five by its name, or a voice in the user's own words. */
const given = (words: string): VoicePick => {
  const { data: name } = Name.safeParse(words);
  return name ? { line: "", name } : { line: "", name: "own", told: words };
};

export const Voices = { LABELS, Line, NAMES, Name, Picked, Text, given };
