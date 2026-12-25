// The closing tag repeats the opening one's attributes, so a bare reminder quoted inside one with an id does not end it.
const PATTERN = /<system-reminder(\s[^>]*)?>([\s\S]*?)<\/system-reminder\1>/g;

const TYPED_HEAD = "\nThe user sent a new message while you were working:\n";
const TYPED_NOTE =
  "\n\nThis is how Claude Code surfaces messages the user sends mid-turn — within the running turn, often alongside the next tool result, rather than as a separate conversation turn. Address the message above as you continue this turn.\n";

const typedWords = (body: string): string | undefined =>
  body.startsWith(TYPED_HEAD) && body.endsWith(TYPED_NOTE)
    ? body.slice(TYPED_HEAD.length, -TYPED_NOTE.length).trim()
    : undefined;

const strip = (text: string): string => text.replace(PATTERN, "").trim();

const read = (text: string): string =>
  text.replace(PATTERN, (_whole, _attributes, body: string) => typedWords(body) ?? "").trim();

// Only the words the user sent mid-turn, since a notice about a task comes in a reminder of the same kind of row.
const typed = (text: string): string | undefined => (strip(text) ? undefined : read(text) || undefined);

export const Reminder = { read, strip, typed };
