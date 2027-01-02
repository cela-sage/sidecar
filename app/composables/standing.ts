export interface StandingsOptions<T> {
  ask: (of: string) => Promise<T>;
  topic: "github.changed" | "pull.changed";
}

export interface Standings<T> {
  failureOf: (of: string) => string | undefined;
  load: (of: string) => void;
  of: (of: string) => T | undefined;
}

/** How things on GitHub stand, each read again when the server hears that it changed. */
export const useStandings = <T>({ ask, topic }: StandingsOptions<T>): Standings<T> => {
  const failures = ref<Record<string, string | undefined>>({});
  const asked = new Set<string>();
  const { book, read } = useApiBook(async (of: string): Promise<T> => {
    try {
      const seen = await ask(of);
      failures.value[of] = undefined;
      return seen;
    } catch (error) {
      failures.value[of] = asSentence(failReason(error) ?? "GitHub didn't answer");
      throw error;
    }
  });

  useEvents().on(topic, ({ data }) => {
    if (asked.has(data.of)) void read(data.of);
  });

  return {
    failureOf: (of) => failures.value[of],
    load: (of) => {
      asked.add(of);
      void read(of);
    },
    of: (of) => book.value[of],
  };
};
