import { Voices, type VoiceName, type VoicePick } from "~~/shared/utils/project";
import type { DraftDomain, DraftTexts } from "./draft";

export interface VoiceTake {
  isOn: boolean;
  label: string;
  line: string;
  name: VoicePick["name"];
}

// What a lead texts when Claude wrote nothing for it, so the step is never empty.
const ANYWAY: Record<VoiceName, string> = {
  cheeky: "nice project. i have notes tho 😏",
  hype: "ok this is gonna be SO good 🔥",
  nerdy: "already found three details i love 🤓",
  real: "read everything, i know where i'd start",
  straight: "read it. i know where to start.",
};

const anyway = (at: number): DraftTexts => ({ takes: ANYWAY, voice: Voices.NAMES[at % Voices.NAMES.length] ?? "real" });

const lineOf = ({ own, takes, voice }: DraftTexts): string => (voice === "own" ? (own?.line ?? "") : takes[voice]);

const labelOf = ({ own, voice }: DraftTexts): string => (voice === "own" ? (own?.label ?? "") : Voices.LABELS[voice]);

/** The five, and under them the one the user described. */
const takesOf = (texts: DraftTexts): VoiceTake[] =>
  [...Voices.NAMES, ...(texts.own ? (["own"] as const) : [])].map((name) => ({
    isOn: name === texts.voice,
    label: labelOf({ ...texts, voice: name }),
    line: lineOf({ ...texts, voice: name }),
    name,
  }));

/** What was written for a lead, in the voice the user left it in. */
const landed = ({ takes, voice }: Pick<DraftTexts, "takes" | "voice">, was?: DraftTexts): DraftTexts => ({
  takes,
  voice: was?.voice ?? voice,
  ...(was?.own ? { own: was.own } : {}),
});

const picked = (texts: DraftTexts, voice: VoicePick["name"]): DraftTexts => ({ ...texts, voice });

const TOLD_MOST = 1200;

/** The text as the user asked for it, beside the five that were written for the lead. */
const told = (texts: DraftTexts, { said, ...written }: { label: string; line: string; said: string }): DraftTexts => {
  const { own, voice } = texts;
  const words = [voice === "own" && own?.told, said].filter(Boolean).join("\n").slice(-TOLD_MOST);
  return { ...texts, own: { ...written, told: words }, voice: "own" };
};

/** What a lead starts with, so it goes on texting the way the user picked. */
const pickOf = ({ texts }: DraftDomain): VoicePick | undefined => {
  if (!texts) return undefined;
  const { own, voice } = texts;
  return { line: lineOf(texts), name: voice, ...(voice === "own" && own ? { label: own.label, told: own.told } : {}) };
};

const WORDS_MOST = 10;
const EVERYONE = /\b(?:all|each|every|everybody|everyone|them|they)\b/i;
// With one of these the voice is only where a new one starts from, so Claude writes it.
const BENT = /\b(?:and|are|but|except|how|is|less|like|more|no|not|or|than|what|why|without)\b|n['’]t\b/i;

/** The one of the five that words name and nothing more, so nobody has to write it. */
const named = (said: string): VoiceName | undefined => {
  const bare = said.toLowerCase();
  const found = Voices.NAMES.filter((name) => bare.includes(Voices.LABELS[name].toLowerCase()));
  const [voice] = found;
  if (!voice || found.length > 1 || said.trim().split(/\s+/).length > WORDS_MOST) return undefined;
  return BENT.test(bare.replace(Voices.LABELS[voice].toLowerCase(), "")) ? undefined : voice;
};

const isForAll = (said: string): boolean => EVERYONE.test(said);

export const DraftVoices = { anyway, isForAll, labelOf, landed, lineOf, named, pickOf, picked, takesOf, told };
