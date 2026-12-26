import type { ChatReacting, ChatReaction, ChatReactions } from "~~/shared/types/reaction";

export interface ReactionAsk extends ChatReacting {
  key: string;
}

export const $reaction = defineStore(() => {
  const { book: books, keep, read } = useApiBook(api.reaction.book);
  const { run: send } = useAction(api.reaction.send);
  const failures = ref<Partial<Record<string, string>>>({});

  const readEach = useKeyReads("reaction.changed", (keys) => Promise.all(keys.map(read)));

  const load = (key: string): void => readEach([key]);

  const all = (key: string): ChatReactions | undefined => books.value[key];

  const of = (key: string, spot: string): ChatReaction[] => all(key)?.[spot] ?? [];

  const ownOf = (key: string, spot: string): ChatReaction[] => of(key, spot).filter(({ by }) => by === "you");

  // It shows at once, and what the server says replaces it either way.
  const react = async ({ key, ...ask }: ReactionAsk): Promise<void> => {
    const { about, emoji, remove = false, spot } = ask;
    const others = of(key, spot).filter((one) => one.by !== "you" || one.emoji !== emoji);
    const now: ChatReaction[] = remove ? others : [...others, { about, at: Date.now(), by: "you", emoji }];
    keep(key, { ...books.value[key], [spot]: now });
    failures.value = { ...failures.value, [spot]: undefined };
    const got = await send(key, ask).catch((error: unknown) => {
      failures.value = { ...failures.value, [spot]: failLine(error, "Could not react") };
      return undefined;
    });
    if (got) keep(key, got);
    else await read(key);
  };

  return { all, failures, load, of, ownOf, react };
});
