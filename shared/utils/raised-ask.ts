import { upperFirst } from "es-toolkit";
import { Notices } from "./notice.ts";

export interface RaisedAsk {
  /** The one sentence that asks, or the one that says it all. */
  headline: string;
  why?: string;
}

const YES_NO = /^yes\s+or\s+no\b[\s:,.]*/iu;
const VERB = /^(?:so\s+)?(?:am|are|can|could|did|do|does|has|have|is|may|must|ok|okay|shall|should|will|would)\b/iu;

// Where the question leans on the words before it, both make the headline while they fit in two lines.
const HEADLINE_MAX = 80;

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
  return { headline: upperFirst(headline), ...(why ? { why } : {}) };
};

const isYesNo = (text: string): boolean => {
  if (YES_NO.test(Notices.raisedText(text)) || (text.includes("✅") && text.includes("❌"))) return true;
  const { question } = splitOf(text);
  return question.endsWith("?") && VERB.test(question) && !/\bor\b/iu.test(question);
};

/** What an agent raised to the user, cut to the sentence that asks. */
export const RaisedAsks = { isYesNo, of: askOf };
