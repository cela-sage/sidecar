import type { PressBook, PressRequest, PressRecord, PressVersion } from "~~/shared/types/press";

export interface PressSpotOf {
  conversation: string;
  turn: string;
  card: number;
}

export const $press = defineStore(() => {
  const events = useEvents();
  const books = shallowRef<Partial<Record<string, PressBook>>>({});
  const asked = new Set<string>();

  const read = async (conversation: string): Promise<void> => {
    const got = await $fetch<PressBook>("/api/presses", { query: { conversation } }).catch(() => undefined);
    if (got) books.value = { ...books.value, [conversation]: got };
  };

  const load = (conversation: string): void => {
    if (asked.has(conversation)) return;
    asked.add(conversation);
    void read(conversation);
  };

  const keyOf = ({ turn, card }: PressSpotOf): string => `${turn}:${card}`;

  const of = (spot: PressSpotOf): PressRecord => books.value[spot.conversation]?.records[keyOf(spot)] ?? { rows: {} };

  const versionOf = (spot: PressSpotOf): PressVersion => books.value[spot.conversation]?.versions[keyOf(spot)] ?? {};

  // A press that never reached the server hands its reason back, and the card that was pressed draws it as its own failure.
  const press = async (ask: PressRequest): Promise<string | undefined> => {
    let refused: string | undefined;
    const got = await $fetch<PressRecord>("/api/presses", { method: "POST", body: ask }).catch((error: unknown) => {
      refused = failReason(error) ?? "the press did nothing";
      return undefined;
    });
    if (!got) return refused;
    const held = books.value[ask.conversation] ?? { records: {}, versions: {} };
    const records = { ...held.records, [keyOf(ask)]: got };
    books.value = { ...books.value, [ask.conversation]: { ...held, records } };
    return undefined;
  };

  events.on("press.changed", ({ data }: { data: { key: string } }) => {
    if (asked.has(data.key)) void read(data.key);
  });
  events.onReady(() => {
    for (const key of asked) void read(key);
  });

  return { load, of, press, versionOf };
});
