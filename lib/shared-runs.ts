export type SharedRuns<T> = (key: string, start: () => Promise<T>) => Promise<T>;

// Whoever asks while a run of the same key is going gets that run, so nothing starts twice.
export const createSharedRuns = <T = void>(): SharedRuns<T> => {
  const running = new Map<string, Promise<T>>();
  return (key, start) => {
    const run = running.get(key) ?? start().finally(() => running.delete(key));
    running.set(key, run);
    return run;
  };
};
