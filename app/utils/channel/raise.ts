import type { AskReply } from "../../../shared/types/asks.ts";
import { Notices } from "../../../shared/utils/notice.ts";
import { Plain } from "../../../shared/utils/plain.ts";

export interface RaiseAnswer {
  label: string;
  /** What the press says of itself, where the label is only yes or no. */
  reason?: string;
  reply: AskReply;
}

export interface RaisedAsk {
  /** The one sentence that asks, or the one that says it all. */
  headline: string;
  why?: string;
}

export interface RaiseAnswersOptions {
  name: string;
  options?: string[];
  text: string;
}

const CUT = /[✅❌\n]|[.?!](?=\s|$)/u;
const LEAD = /^(?:[\s,;:=]|\b(?:means?|says?|is|and|here)\b)+/iu;
const TO = /^to\s+/iu;
const TAIL = /(?:[\s,;]|\b(?:and|or|your|then)\b)+$/iu;
const NOUN = /(?:\bthe|[✅❌]\s*(?:and|or|,|\/))\s*$/iu;
const NAMED = /^(?:for\s+)?(?:yes|no)$/iu;
const YES_NO = /^yes\s+or\s+no\b[\s:,.]*/iu;
const VERB = /^(?:so\s+)?(?:am|are|can|could|did|do|does|has|have|is|may|must|ok|okay|shall|should|will|would)\b/iu;

// Where the question leans on the words before it, both make the headline while they fit in two lines.
const HEADLINE_MAX = 80;

const SAID = {
  "✅": [/\byes\s+means\b/giu, /✅/gu],
  "❌": [/\bno\s+means\b/giu, /❌/gu],
} as const;

// A meaning after "to" may be one word, as in "❌ to hold", and elsewhere one word is a stray like "✅ here".
const clauseAfter = (text: string, at: number): string | undefined => {
  const rest = text.slice(at);
  const end = rest.search(CUT);
  const lead = (end < 0 ? rest : rest.slice(0, end)).replace(LEAD, "");
  const clause = Plain.of(lead.replace(TO, "").replace(TAIL, ""));
  const least = TO.test(lead) ? 1 : 2;
  if (!clause || NAMED.test(clause) || clause.split(/\s+/u).length < least) return undefined;
  return clause.charAt(0).toUpperCase() + clause.slice(1);
};

// "Your ✅ lands it" names a meaning, while "the ✅" or the first of "✅ and ❌" only names the reaction.
const meaningOf = (text: string, emoji: keyof typeof SAID): string | undefined => {
  for (const pattern of SAID[emoji])
    for (const { index, 0: mark } of text.matchAll(pattern)) {
      const clause = NOUN.test(text.slice(0, index)) ? undefined : clauseAfter(text, index + mark.length);
      if (clause) return clause;
    }
  return undefined;
};

const sentencesOf = (text: string): string[] =>
  [...new Intl.Segmenter("en", { granularity: "sentence" }).segment(text)]
    .map(({ segment }) => segment.trim())
    .filter(Boolean);

interface Split {
  before: string;
  question: string;
  after: string[];
}

const splitOf = (text: string): Split => {
  const said = sentencesOf(Notices.raisedText(text).replace(YES_NO, ""));
  const at = Math.max(
    said.findIndex((one) => one.endsWith("?")),
    0,
  );
  return {
    after: said.slice(at + 1).filter((one) => !/[✅❌]/u.test(one)),
    before: said.slice(0, at).join(" "),
    question: said[at] ?? "",
  };
};

const askOf = (text: string): RaisedAsk => {
  const { after, before, question } = splitOf(text);
  const whole = [before, question].filter(Boolean).join(" ");
  const isShort = whole.length <= HEADLINE_MAX;
  const headline = isShort ? whole : question;
  const why = [...(isShort ? [] : [before]), ...after].join(" ").trim();
  return { headline: headline.charAt(0).toUpperCase() + headline.slice(1), ...(why ? { why } : {}) };
};

const isYesNo = (text: string): boolean => {
  if (YES_NO.test(Notices.raisedText(text)) || (text.includes("✅") && text.includes("❌"))) return true;
  const { question } = splitOf(text);
  return question.endsWith("?") && VERB.test(question) && !/\bor\b/iu.test(question);
};

const answers = ({ text, name, options }: RaiseAnswersOptions): RaiseAnswer[] => {
  if (options?.length) return options.map((label) => ({ label, reply: { text: label } }));
  if (!isYesNo(text)) return [];
  return [
    {
      label: "Yes",
      reply: { pick: "✅" },
      reason: meaningOf(text, "✅") ?? `Reacts with a check, and ${name} goes on`,
    },
    { label: "No", reply: { pick: "❌" }, reason: meaningOf(text, "❌") ?? `Reacts with a cross, and ${name} stops` },
  ];
};

export const ChannelRaise = { answers, askOf };
