const memory = (): Storage => {
  const kept = new Map<string, string>();
  return {
    get length(): number {
      return kept.size;
    },
    clear: () => kept.clear(),
    getItem: (key) => kept.get(String(key)) ?? null, // external contract
    key: (index) => [...kept.keys()][index] ?? null, // external contract
    removeItem: (key) => void kept.delete(String(key)),
    setItem: (key, value) => void kept.set(String(key), String(value)),
  };
};

// A sandboxed document throws on storage, so a page that doesn't guard it would die at its first read.
export const installMemory = (): void => {
  for (const name of ["localStorage", "sessionStorage"])
    Object.defineProperty(window, name, { configurable: true, value: memory() });
};
