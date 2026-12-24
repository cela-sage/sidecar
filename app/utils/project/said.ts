import type { DraftDomain } from "./draft";

const joined = ({ lead }: DraftDomain): string => `done, ${lead}'s on it`;
const given = ({ lead }: DraftDomain, name: string): string => `done, ${lead} takes ${name}`;
const left = (name: string): string => `ok, ${name} is out`;
const alone = (words: string, lead: string): string => `${words}. drop ${lead} too?`;
const kept = (lead: string): string => `ok, ${lead} stays`;
const renamed = (name: string): string => `done, it's ${name} now`;
const merged = ({ lead }: DraftDomain): string => `done, ${lead} takes both`;

/** What Chief of Staff answers to a change it made at once. */
export const ChartSaid = { BACK: "ok, it's back", alone, given, joined, kept, left, merged, renamed };
