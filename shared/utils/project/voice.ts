import z from "zod";

const NAMES = ["real", "hype", "straight", "nerdy", "cheeky", "unfiltered"] as const;

const LABELS: Record<(typeof NAMES)[number], string> = {
  cheeky: "Cheeky",
  hype: "Hype",
  nerdy: "Nerdy",
  real: "Real one",
  straight: "No fluff",
  unfiltered: "Unfiltered",
};

/** The voices a lead can have before the user picked one, since nobody is roasted unasked. */
const UNASKED = NAMES.filter((name) => name !== "unfiltered");

const Name = z.enum(NAMES);
const Text = z.string().trim().min(1).max(200);
const Label = z.string().trim().min(1).max(24);

const Picked = z.object({
  name: Name.or(z.literal("own")),
  line: z.string().max(200).default(""),
  told: z.string().trim().max(1200).optional(),
  label: Label.optional(),
});

const Line = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("texts"), name: z.string(), voice: Name, takes: z.record(Name, Text) }),
  z.object({ kind: z.literal("own"), name: z.string(), label: Label, text: Text }),
  z.object({ kind: z.literal("done") }),
  z.object({ kind: z.literal("failed"), failure: z.string() }),
]);

export type VoiceName = z.infer<typeof Name>;
export type VoicePick = z.infer<typeof Picked>;
export type VoiceLine = z.infer<typeof Line>;

const given = (words: string): VoicePick => {
  const { data: name } = Name.safeParse(words);
  return name ? { line: "", name } : { line: "", name: "own", told: words };
};

export const Voices = { LABELS, Line, NAMES, Name, Picked, Text, UNASKED, given };
