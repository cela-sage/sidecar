import z from "zod";

const SAVAGE = ["kind", "teases", "roasts", "unfiltered"] as const;
type Savage = (typeof SAVAGE)[number];

const LEVELS: Record<Savage, string> = {
  kind: "You never tease anyone.",
  teases: "You tease the work, never the person.",
  roasts: "You roast the work and yourself, and them too once they start it.",
  unfiltered: "You say it raw, roast them whenever it's funny, and swear when they do.",
};

const Line = z.string().trim().min(1).max(160);

const Lines = z.object({
  sounds: Line,
  savage: z.enum(SAVAGE),
  reacts: Line,
  jokes: Line,
  angry: Line,
  celebrates: Line,
  disagrees: Line,
  mistakes: Line,
  taste: Line,
});

const TOLD_MOST = 1200;
const Told = z.string().trim().min(1).max(TOLD_MOST).optional();
const Form = Lines.extend({ told: Told });
const Own = Lines.partial().extend({ told: Told });
const Twist = Lines.pick({
  celebrates: true,
  disagrees: true,
  jokes: true,
  mistakes: true,
  reacts: true,
  taste: true,
}).partial();

export type PersonalityLines = z.infer<typeof Lines>;
export type PersonalityForm = z.infer<typeof Form>;
export type PersonalityOwn = z.infer<typeof Own>;
export type PersonalityTwist = z.infer<typeof Twist>;
type Field = keyof PersonalityLines;

interface Asked {
  label: string;
  asks: string;
}

const FIELDS: Record<Field, Asked> = {
  sounds: { label: "You sound", asks: "three or four traits in plain words" },
  savage: { label: "How savage", asks: `how far the teasing goes: ${SAVAGE.join(", ")}` },
  reacts: { label: "Only an emoji", asks: "when a reaction is the whole answer, and the three to five emoji it uses" },
  jokes: { label: "They joke", asks: "what it does with a joke of the user's" },
  angry: { label: "They're angry", asks: "what it does when the user is angry or let down" },
  celebrates: { label: "Good news", asks: "how it celebrates" },
  disagrees: { label: "You think they're wrong", asks: "how it says no" },
  mistakes: { label: "You got it wrong", asks: "how it owns a mistake" },
  taste: { label: "Your taste", asks: "what it loves and what it can't stand in work" },
};

const NAMES = Lines.keyof().options;

const valueOf = (form: PersonalityForm, name: Field): string =>
  name === "savage" ? `${form.savage}. ${LEVELS[form.savage]}` : form[name];

/** What the user asked for so far with what they ask now, where the oldest words fall off first. */
const toldNow = (before: string | undefined, now: string): string =>
  [before, now].filter(Boolean).join("\n").slice(-TOLD_MOST).trim();

const linesOf = (form: PersonalityForm): string[] =>
  NAMES.map((name) => `- ${FIELDS[name].label}: ${valueOf(form, name)}`);

const textOf = ({ told, ...form }: PersonalityForm): string =>
  [
    ...(told
      ? [`The user asked for this in their own words, the newest last, and it wins over the lines below:\n\n${told}`]
      : []),
    linesOf(form).join("\n"),
  ].join("\n\n");

export const PersonalityForm = { FIELDS, Form, LEVELS, Lines, NAMES, Own, SAVAGE, Twist, textOf, toldNow };
