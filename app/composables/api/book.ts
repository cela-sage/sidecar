import type { ShallowRef } from "vue";

export interface ApiBook<T> {
  book: ShallowRef<Partial<Record<string, T>>>;
  keep: (key: string, answer: T) => void;
  read: (key: string) => Promise<void>;
}

interface Landing<T> {
  answer: T;
  key: string;
  turn: number;
}

export const useApiBook = <T>(ask: (key: string) => Promise<T>): ApiBook<T> => {
  const book = shallowRef<Partial<Record<string, T>>>({});
  const landed = new Map<string, number>();
  let asked = 0;

  const land = ({ answer, key, turn }: Landing<T>): void => {
    if (turn < (landed.get(key) ?? 0)) return;
    landed.set(key, turn);
    book.value = { ...book.value, [key]: answer };
  };

  const keep = (key: string, answer: T): void => land({ answer, key, turn: ++asked });

  const read = async (key: string): Promise<void> => {
    const turn = ++asked;
    try {
      land({ answer: await ask(key), key, turn });
    } catch {
      return;
    }
  };

  return { book, keep, read };
};
