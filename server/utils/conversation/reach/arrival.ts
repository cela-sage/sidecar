const arriving = new Map<string, number>();
const wroteAt = new Map<string, number>();

const count = (key: string, by: number): void => {
  const now = (arriving.get(key) ?? 0) + by;
  if (now) arriving.set(key, now);
  else arriving.delete(key);
};

const during = async <T>(key: string, send: () => Promise<T>): Promise<T> => {
  count(key, 1);
  try {
    return await send();
  } finally {
    count(key, -1);
  }
};

/** Somebody has words for it, which are on their way from now on. */
const wrote = (key: string): void => void wroteAt.set(key, Date.now());

const lastAt = (key: string): number => wroteAt.get(key) ?? 0;

export const Arrivals = { during, has: (key: string): boolean => arriving.has(key), lastAt, wrote };
