export interface ApiAction<T, A extends unknown[]> {
  isPending: ComputedRef<boolean>;
  /** Asks the server, and throws what it refused with, so the place that was pressed says it. */
  run: (...args: A) => Promise<T>;
}

/** Something the server does when it is told to, such as a save or a press. */
export const useAction = <T, A extends unknown[]>(ask: (...args: A) => Promise<T>): ApiAction<T, A> => {
  const running = ref(0);
  const run = async (...args: A): Promise<T> => {
    running.value += 1;
    try {
      return await ask(...args);
    } finally {
      running.value -= 1;
    }
  };
  return { isPending: computed(() => running.value > 0), run };
};
