import type { AskReply } from "../../../shared/types/asks.ts";
import { Plain } from "../../../shared/utils/plain.ts";
import { RaisedAsks } from "../../../shared/utils/raised-ask.ts";
import { capital } from "../text/label.ts";

export interface RaiseAnswer {
  label: string;
  /** What the press says of itself, where the label is only yes or no. */
  reason?: string;
  reply: AskReply;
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
// A check also stands beside what is done, so it asks for one only where the words around it call it a reaction.
const ASKS_CHECK =
  /\b(?:react(?:s|ion|ing)?|with|your|an?|the|my|on|for|until|once|after|you)\s+✅|✅\s*(?:to\b|means\b|=)/iu;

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
  return capital(clause);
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

const answers = ({ text, name, options }: RaiseAnswersOptions): RaiseAnswer[] => {
  if (options?.length) return options.map((label) => ({ label, reply: { text: label } }));
  const reason = meaningOf(text, "✅") ?? `Reacts with a check, and ${name} goes on`;
  if (!RaisedAsks.isYesNo(text))
    return ASKS_CHECK.test(text) ? [{ label: "✅ Go ahead", reply: { pick: "✅" }, reason }] : [];
  return [
    { label: "Yes", reply: { pick: "✅" }, reason },
    { label: "No", reply: { pick: "❌" }, reason: meaningOf(text, "❌") ?? `Reacts with a cross, and ${name} stops` },
  ];
};

export const ChannelRaise = { answers };
