const MOST = 20;
const BESIDE = 12;
const EXPLAINED = 60;
const DRAWN = /^(:{2,}|`{3,})[\s\S]*?^\1$/gm;
const TABLE = /^\|.*$/gm;
const ADDRESS = /\]\([^)]*\)|https?:\/\/\S+/g;
const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’.:-]*/gu;

interface RoomAsked {
  text: string;
  isReacting: boolean;
}

/** The words somebody reads as sentences, since a card, a table or a drawing is looked at. */
const wordsOf = (text = ""): number =>
  text.replace(DRAWN, "").replace(TABLE, "").replace(ADDRESS, " ").match(WORD)?.length ?? 0;

const roomOf = (isReacting: boolean): number => (isReacting ? BESIDE : MOST);

const mayComeBack = (text?: string): boolean => wordsOf(text) > BESIDE;

const WHY = {
  long: `people write about 10. Keep one thought: the answer, or what you think. The next thought is a text of its own. The numbers, the cause and how it was before go on the ticket or in a file, and you attach that. Keep the words that say which thing you mean, and what makes it sound like you. An explanation they asked for, or news on several things, can take ${EXPLAINED}: then send it again.`,
  beside:
    "your reaction, not sent either, may already say it. Send the reaction alone, unless your words tell them something they asked for or will act on: then send it again, as short as you can.",
};

const refusalOf = ({ text, isReacting }: RoomAsked): string | undefined => {
  const words = wordsOf(text);
  if (words <= roomOf(isReacting)) return undefined;
  return `Not sent yet. That is ${words} words in one text, and ${isReacting ? WHY.beside : WHY.long}`;
};

/** Told its length at once, a text that waits for the one before it doesn't come back a second time. */
const waitingOf = ({ text, isReacting }: RoomAsked): string => {
  const words = wordsOf(text);
  const most = roomOf(isReacting);
  const short = words > most ? ` It has ${words} words, so get it down to ${most} too.` : "";
  return `Not sent yet, since the text you wrote before it came back. Send that one first, then this one if it still fits.${short}`;
};

export const MessageRoom = { BESIDE, MOST, mayComeBack, refusalOf, waitingOf, wordsOf };
