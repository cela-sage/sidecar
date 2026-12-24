import { Voices, type VoiceName, type VoicePick } from "~~/shared/utils/project";
import type { DraftDomain, DraftTexts } from "./draft";

export interface VoiceTake {
  isOn: boolean;
  label: string;
  line: string;
  name: VoicePick["name"];
}

const LABELS: Record<VoicePick["name"], string> = {
  cheeky: "Cheeky",
  hype: "Hype",
  nerdy: "Nerdy",
  own: "Yours",
  real: "Real one",
  straight: "No fluff",
};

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

const labelOf = ({ voice }: DraftTexts): string => LABELS[voice];

const takesOf = (texts: DraftTexts): VoiceTake[] =>
  Voices.NAMES.map((one) => {
    const name = texts.own?.from === one ? "own" : one;
    return { isOn: name === texts.voice, label: LABELS[name], line: lineOf({ ...texts, voice: name }), name };
  });

/** What was written for a lead, in the voice the user left it in. */
const landed = ({ takes, voice }: Pick<DraftTexts, "takes" | "voice">, was?: DraftTexts): DraftTexts => ({
  takes,
  voice: was?.voice ?? voice,
  ...(was?.own ? { own: was.own } : {}),
});

const picked = (texts: DraftTexts, voice: VoicePick["name"]): DraftTexts => ({ ...texts, voice });

const TOLD_MOST = 1200;

/** The text as the user asked for it, which takes the place of the voice it had. */
const told = (texts: DraftTexts, { line, said }: { line: string; said: string }): DraftTexts => {
  const { own, voice } = texts;
  const from = own?.from ?? (voice === "own" ? "real" : voice);
  const words = [voice === "own" && own?.told, said].filter(Boolean).join("\n").slice(-TOLD_MOST);
  return { ...texts, own: { from, line, told: words }, voice: "own" };
};

/** What a lead starts with, so it goes on texting the way the user picked. */
const pickOf = ({ texts }: DraftDomain): VoicePick | undefined => {
  if (!texts) return undefined;
  const { own, voice } = texts;
  return { line: lineOf(texts), name: voice, ...(voice === "own" && own ? { told: own.told } : {}) };
};

export const DraftVoices = { anyway, labelOf, landed, lineOf, pickOf, picked, takesOf, told };
