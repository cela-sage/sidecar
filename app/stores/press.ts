import type { PressRequest, PressRecord, PressVersion } from "~~/shared/types/press";

export interface PressSpotOf {
  conversation: string;
  turn: string;
  card: number;
}

export const $press = defineStore(() => {
  const { book: books, keep, read } = useApiBook(api.press.book);
  const { run: send } = useAction(api.press.send);

  const readEach = useKeyReads("press.changed", (keys) => Promise.all(keys.map(read)));

  const load = (key: string): void => readEach([key]);

  const keyOf = ({ turn, card }: PressSpotOf): string => `${turn}:${card}`;

  const of = (spot: PressSpotOf): PressRecord => books.value[spot.conversation]?.records[keyOf(spot)] ?? { rows: {} };

  const versionOf = (spot: PressSpotOf): PressVersion => books.value[spot.conversation]?.versions[keyOf(spot)] ?? {};

  // A press that never reached the server hands its reason back, and the card that was pressed draws it as its own failure.
  const press = (ask: PressRequest): Promise<string | undefined> =>
    failureOf(
      async () => {
        const got = await send(ask);
        const held = books.value[ask.conversation] ?? { records: {}, versions: {} };
        keep(ask.conversation, { ...held, records: { ...held.records, [keyOf(ask)]: got } });
      },
      (error) => failReason(error) ?? "the press did nothing",
    );

  return { load, of, press, versionOf };
});
