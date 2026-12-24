import type { ChatReacting, ChatReaction, ChatReactions } from "~~/shared/types/reaction";

export interface ReactionAsk extends ChatReacting {
  key: string;
}

/** What an agent has not read yet, as the notes its next message opens with, up to the newest one. */
export interface ReactionsOwed {
  notes: QuoteNote[];
  to?: number;
}

export const $reaction = defineStore(() => {
  const events = useEvents();
  const books = shallowRef<Partial<Record<string, ChatReactions>>>({});
  const failures = ref<Partial<Record<string, string>>>({});
  const asked = new Set<string>();
  const carried = new Map<string, number>();

  const keep = (key: string, book: ChatReactions): void => {
    books.value = { ...books.value, [key]: book };
  };

  const read = async (key: string): Promise<void> => {
    const got = await $fetch<ChatReactions>(`/api/sessions/${key}/reactions`).catch(() => undefined);
    if (got) keep(key, got);
  };

  const load = (key: string): void => {
    if (asked.has(key)) return;
    asked.add(key);
    void read(key);
  };

  const of = (key: string, spot: string): ChatReaction[] => books.value[key]?.[spot] ?? [];

  const ownOf = (key: string, spot: string): ChatReaction[] => of(key, spot).filter(({ by }) => by === "you");

  // It shows at once, and what the server says replaces it either way.
  const react = async ({ key, ...ask }: ReactionAsk): Promise<boolean> => {
    const { about, emoji, remove = false, spot } = ask;
    const others = of(key, spot).filter((one) => one.by !== "you" || one.emoji !== emoji);
    const now: ChatReaction[] = remove ? others : [...others, { about, at: Date.now(), by: "you", emoji }];
    keep(key, { ...books.value[key], [spot]: now });
    failures.value = { ...failures.value, [spot]: undefined };
    const got = await $fetch<ChatReactions>(`/api/sessions/${key}/reactions`, { method: "POST", body: ask }).catch(
      (error: unknown) => {
        failures.value = { ...failures.value, [spot]: failLine(error, "Could not react") };
        return undefined;
      },
    );
    if (got) keep(key, got);
    else await read(key);
    return !!got;
  };

  // Marked as a message leaves with them, so one sent before the server answers never carries them twice.
  const take = (key: string): ReactionsOwed => {
    const since = carried.get(key) ?? 0;
    const owed = Object.values(books.value[key] ?? {})
      .map((list) => list.filter((one) => one.by === "you" && !one.isHeard && one.at > since))
      .filter((list) => list.length);
    const to = Math.max(0, ...owed.flat().map(({ at }) => at));
    if (!to) return { notes: [] };
    carried.set(key, to);
    const notes = owed.flatMap((list): QuoteNote[] => {
      const about = list.at(-1)?.about;
      return about ? [{ ...about, note: list.map(({ emoji }) => emoji).join(" ") }] : [];
    });
    return { notes, to };
  };

  /** The message that carried them never landed, so the next one does. */
  const dropped = (key: string): void => {
    carried.delete(key);
  };

  events.on("reaction.changed", ({ data }: { data: { key: string } }) => {
    if (asked.has(data.key)) void read(data.key);
  });
  events.onReady(() => {
    for (const key of asked) void read(key);
  });

  return { dropped, failures, load, of, ownOf, react, take };
});
