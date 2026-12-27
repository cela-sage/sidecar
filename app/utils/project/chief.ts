import { Texting } from "~~/shared/utils/project";
import type { FlowStep } from "./draft";

interface Stock {
  done: string;
  lost: string;
}

const SENTENCES: Stock = { done: "There you go.", lost: "That didn't go through. Can you send it again?" };
const TEXTS: Stock = { done: "there you go", lost: "that didn't go through. send it again?" };

const at = (step?: FlowStep): Stock => (Texting.hasVoice(step) ? TEXTS : SENTENCES);

const written = (words: string, step?: FlowStep): string =>
  Texting.hasVoice(step) ? words : asSentence(capital(words));

export const ChiefSaid = { at, written };
