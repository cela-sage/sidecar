import { emojiToName, nameToEmoji } from "gemoji";

export type Verdict = "yes" | "no";

const VARIANT = "️";
const SHORTCODE = /^:([^:\s]+):$/;
const KEYCAP = /^[#*0-9]️?⃣$/u;
const PICTURE = /^(?:\p{Extended_Pictographic}|\p{Regional_Indicator}{2})/u;
const VERDICTS: Record<string, Verdict> = { "✅": "yes", "👍": "yes", "❌": "no", "👎": "no" };

const isOne = (text: string): boolean => [...new Intl.Segmenter().segment(text)].length === 1;

// One emoji reads as several byte strings, with or without its variation selector, so the form gemoji knows is the stored one.
const canonical = (emoji: string): string =>
  [emoji, `${emoji}${VARIANT}`, emoji.replaceAll(VARIANT, "")].find((form) => emojiToName[form]) ?? emoji;

const parse = (input: string): string | undefined => {
  const word = input.trim();
  const named = SHORTCODE.exec(word)?.[1];
  if (named) return nameToEmoji[named];
  return isOne(word) && (KEYCAP.test(word) || PICTURE.test(word)) ? canonical(word) : undefined;
};

const codeOf = (emoji: string): string | undefined => emojiToName[canonical(emoji)];

const verdictOf = (emoji: string): Verdict | undefined => VERDICTS[emoji];

export const Emoji = { ANSWERS: Object.keys(VERDICTS), TAKE: "🙋", codeOf, parse, verdictOf };
