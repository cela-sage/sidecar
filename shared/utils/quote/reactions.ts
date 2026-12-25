import { Emoji } from "../emoji.ts";
import { Plain } from "../plain.ts";
import { QuoteNotes, type QuoteNote } from "./notes.ts";

const emojisOf = ({ note }: QuoteNote): string[] => {
  const words = note.split(/\s+/).filter(Boolean);
  return words.every((word) => Emoji.parse(word)) ? words : [];
};

const isReaction = (note: QuoteNote): boolean => !!emojisOf(note).length;

/** A message with the reactions its agent has not read yet, ahead of its own notes and words. */
const ahead = (text: string, reactions: QuoteNote[]): string => {
  if (!reactions.length) return text;
  const { after, lead, notes } = QuoteNotes.parse(text);
  if (!notes.length) return QuoteNotes.textOf(reactions, text);
  return [lead, QuoteNotes.textOf([...reactions, ...notes], after)].filter(Boolean).join("\n\n");
};

/** A message without the reactions it carried to its agent, which the chat draws on the bubbles they sit on. */
const without = (text: string): string => {
  const { after, lead, notes } = QuoteNotes.parse(text);
  if (!notes.some(isReaction)) return text;
  const kept = notes.filter((note) => !isReaction(note));
  return [lead, QuoteNotes.textOf(kept, after)].filter(Boolean).join("\n\n");
};

/** Whether a message is the user's reaction and nothing else, which asks for no answer. */
const isAlone = (text: string): boolean => !!text.trim() && !without(text).trim();

/** What a message says in one line: its own words, else its last note, else the reaction it is. */
const lineOf = (text: string): string => {
  const { after, lead, notes } = QuoteNotes.parse(text);
  if (!notes.length) return Plain.of(text);
  const words = after || notes.findLast((note) => note.note && !isReaction(note))?.note || lead;
  return Plain.of(words) || notes.flatMap(emojisOf).join(" ") || Plain.of(notes.at(-1)?.quote ?? "");
};

export const QuoteReactions = { ahead, isAlone, lineOf, without };
