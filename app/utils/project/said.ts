import type { DraftDomain } from "./draft";

const joined = ({ lead }: DraftDomain): string => `done, ${lead}'s on it`;
const given = ({ lead }: DraftDomain, name: string): string => `done, ${lead} takes ${name}`;
const left = (name: string): string => `ok, ${name} is out`;
const renamed = (name: string): string => `done, it's ${name} now`;
const merged = ({ lead }: DraftDomain): string => `done, ${lead} takes both`;

/** What Chief of Staff answers to a change it made at once. */
export const ChartSaid = { BACK: "ok, it's back", given, joined, left, merged, renamed };
