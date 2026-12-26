const arriving = new Map<string, number>();

const count = (key: string, by: number): void => {
  const now = (arriving.get(key) ?? 0) + by;
  if (now) arriving.set(key, now);
  else arriving.delete(key);
};

/** Marks words as on their way to an agent, until it has read them or turned them away. */
const during = async <T>(key: string, send: () => Promise<T>): Promise<T> => {
  count(key, 1);
  try {
    return await send();
  } finally {
    count(key, -1);
  }
};

export const Arrivals = { during, has: (key: string): boolean => arriving.has(key) };
