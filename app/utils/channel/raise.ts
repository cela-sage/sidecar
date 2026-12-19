import { Plain } from "../../../shared/utils/plain.ts";

export interface RaiseAnswer {
  label: "Yes" | "No";
  emoji: "✅" | "❌";
  reason: string;
}

const CUT = /[✅❌\n]|[.?!](?=\s|$)/u;
const LEAD = /^(?:[\s,;:=]|\b(?:means?|says?|is|and|here)\b)+/iu;
const TO = /^to\s+/iu;
const TAIL = /(?:[\s,;]|\b(?:and|or|your|then)\b)+$/iu;
const NOUN = /(?:\bthe|[✅❌]\s*(?:and|or|,|\/))\s*$/iu;
const NAMED = /^(?:for\s+)?(?:yes|no)$/iu;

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
const meaningOf = (text: string, emoji: RaiseAnswer["emoji"]): string | undefined => {
  for (const pattern of SAID[emoji])
    for (const { index, 0: mark } of text.matchAll(pattern)) {
      const clause = NOUN.test(text.slice(0, index)) ? undefined : clauseAfter(text, index + mark.length);
      if (clause) return clause;
    }
  return undefined;
};

const answers = ({ text, name }: { text: string; name: string }): RaiseAnswer[] => [
  { label: "Yes", emoji: "✅", reason: meaningOf(text, "✅") ?? `Reacts with a check, and ${name} goes on` },
  { label: "No", emoji: "❌", reason: meaningOf(text, "❌") ?? `Reacts with a cross, and ${name} stops` },
];

export const ChannelRaise = { answers };
