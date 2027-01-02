const MOST = 45;
const EXPLAINED = 60;
const DRAWN = /^(:{2,}|`{3,})[\s\S]*?^\1$/gm;
const TABLE = /^\|.*$/gm;
const ADDRESS = /\]\([^)]*\)|https?:\/\/\S+/g;
const WORD = /[\p{L}\p{N}][\p{L}\p{N}'’.:-]*/gu;

/** The words somebody reads as sentences, since a card, a table or a drawing is looked at. */
const wordsOf = (text = ""): number =>
  text.replace(DRAWN, "").replace(TABLE, "").replace(ADDRESS, " ").match(WORD)?.length ?? 0;

const isLong = (text?: string): boolean => wordsOf(text) > MOST;

const refusalOf = (text: string): string | undefined =>
  isLong(text)
    ? `Not sent yet. That is ${wordsOf(text)} words in one text, and people write about 10. Keep the answer, what you think and the one doubt that could change what they do. The numbers, the cause and how it was before go on the ticket or in a file, and you attach that. A second thought is a text of its own. Keep the words that say which thing you mean. An explanation they asked for, or news on several things, can take ${EXPLAINED}: then send it again.`
    : undefined;

export const MessageRoom = { MOST, isLong, refusalOf, wordsOf };
