import { Voices, type VoiceName } from "~~/shared/utils/project";
import type { DraftDomain } from "./draft";

const drawn = (why = "Here's who I'd put on it."): string => `Love it. ${why}`;
const joined = ({ lead }: DraftDomain): string => `Done. ${lead}'s on it.`;
const given = ({ lead }: DraftDomain, name: string): string => `Done. ${lead} takes ${name}.`;
const left = (name: string): string => `OK, ${name} is out.`;
const alone = (words: string, lead: string): string => `${words} Should I drop ${lead} too?`;
const kept = (lead: string): string => `OK, ${lead} stays.`;
const renamed = (name: string): string => `Done. It's ${name} now.`;
const merged = ({ lead }: DraftDomain): string => `Done. ${lead} takes both.`;
const voiced = (voice: VoiceName, lead?: string): string => `Done. ${lead ?? "Everyone"}'s on ${Voices.LABELS[voice]}.`;

export const ChartSaid = { BACK: "OK, it's back.", alone, drawn, given, joined, kept, left, merged, renamed, voiced };
