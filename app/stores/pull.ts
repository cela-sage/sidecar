import type { PullSeen } from "~~/shared/types/pull";

export const $pull = defineStore(() => {
  const failures = ref<Record<string, string | undefined>>({});
  const { book, read: ask } = useApiBook(async (of: string): Promise<PullSeen> => {
    try {
      const seen = await api.pull.view(of);
      failures.value[of] = undefined;
      return seen;
    } catch (error) {
      failures.value[of] = asSentence(failReason(error) ?? "GitHub didn't answer");
      throw error;
    }
  });
  const asked = new Set<string>();
  const events = useEvents();

  events.on("pull.changed", ({ data }) => {
    if (asked.has(data.of)) void ask(data.of);
  });

  const load = (of: string): void => {
    asked.add(of);
    void ask(of);
  };

  const of = (name: string): PullSeen | undefined => book.value[name];

  const failureOf = (name: string): string | undefined => failures.value[name];

  return { failureOf, load, of };
});
