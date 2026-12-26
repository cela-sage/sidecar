import z from "zod";
import { Documents, type Kept } from "../../db/documents.ts";
import { Presences } from "../conversation/list/presence.ts";

const AGREED = { kind: "claude.restart", key: "agreed", schema: z.string() };
const GOING = "claude.restarting";

const going = new Set<string>();

export interface RestartNote {
  key: string;
  version: string;
}

const agreed = (): string | undefined => Documents.get(AGREED);

const agree = (version: string): void => Documents.put({ kind: AGREED.kind, key: AGREED.key, value: version });

const left = ({ key, version }: RestartNote): void => Documents.put({ kind: GOING, key, value: version });

const back = (key: string): boolean => Documents.drop(GOING, key);

const away = (): Kept<string>[] => Documents.all(GOING, z.string());

const during = async <T>(note: RestartNote, restart: () => Promise<T>): Promise<T> => {
  going.add(note.key);
  left(note);
  try {
    const done = await restart();
    back(note.key);
    return done;
  } finally {
    going.delete(note.key);
  }
};

const isGoing = (key: string): boolean => going.has(key);

const isAway = (key: string): boolean =>
  isGoing(key) || (!!Documents.at(GOING, key) && Presences.ofKey(key) === "offline");

export const ClaudeBook = { agree, agreed, away, back, during, isAway, isGoing, left };
