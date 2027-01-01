import { Moves } from "../list/move.ts";

const pages = new Set<string[]>();

/** A window tells in which chats the user has words not sent yet, for as long as it stays connected. */
const hold = (keys: string[]): (() => void) => {
  pages.add(keys);
  return () => void pages.delete(keys);
};

const has = (key: string): boolean => [...pages].some((keys) => keys.some((one) => Moves.latest(one) === key));

export const Drafts = { has, hold };
