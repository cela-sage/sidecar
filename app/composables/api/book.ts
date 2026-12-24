import type { ShallowRef } from "vue";

export interface ApiBook<T> {
  /** The last good answer by key, which a failed read leaves as it is. */
  book: ShallowRef<Partial<Record<string, T>>>;
  keep: (key: string, answer: T) => void;
  read: (key: string) => Promise<void>;
}

/** Reads one answer for each key, such as each conversation, and holds them side by side. */
export const useApiBook = <T>(ask: (key: string) => Promise<T>): ApiBook<T> => {
  const book = shallowRef<Partial<Record<string, T>>>({});

  const keep = (key: string, answer: T): void => {
    book.value = { ...book.value, [key]: answer };
  };

  const read = async (key: string): Promise<void> => {
    try {
      keep(key, await ask(key));
    } catch {
      return;
    }
  };

  return { book, keep, read };
};
