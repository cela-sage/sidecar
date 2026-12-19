export interface RaiseAnswer {
  label: "Yes" | "No";
  emoji: "✅" | "❌";
  reason: string;
}

const CUT = /[✅❌:]|[.?!](?=\s|$)/u;
const LEAD = /^(?:[\s,;]|\b(?:means?|says?|is|to|and|here)\b)+/iu;
const TAIL = /(?:[\s,;]|\b(?:and|or|your|then)\b)+$/iu;
const NOUN = /(?:\bthe|[✅❌]\s*(?:and|or|,|\/))\s*$/iu;

const SAID = {
  "✅": [/\byes\s+means\b/giu, /✅/gu],
  "❌": [/\bno\s+means\b/giu, /❌/gu],
} as const;

const clauseAfter = (text: string, at: number): string => {
  const rest = text.slice(at);
  const end = rest.search(CUT);
  return (end < 0 ? rest : rest.slice(0, end)).replace(LEAD, "").replace(TAIL, "");
};

// "Your ✅ lands it" names a meaning, while "the ✅" or the first of "✅ and ❌" only names the reaction.
const meaningOf = (text: string, emoji: RaiseAnswer["emoji"]): string | undefined => {
  for (const pattern of SAID[emoji])
    for (const { index, 0: mark } of text.matchAll(pattern)) {
      if (NOUN.test(text.slice(0, index))) continue;
      const clause = clauseAfter(text, index + mark.length);
      if (clause.split(/\s+/u).length > 1) return clause.charAt(0).toUpperCase() + clause.slice(1);
    }
  return undefined;
};

const answers = ({ text, name }: { text: string; name: string }): RaiseAnswer[] => [
  { label: "Yes", emoji: "✅", reason: meaningOf(text, "✅") ?? `Reacts with a check, and ${name} goes on` },
  { label: "No", emoji: "❌", reason: meaningOf(text, "❌") ?? `Reacts with a cross, and ${name} stops` },
];

export const ChannelRaise = { answers };
