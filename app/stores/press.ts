import type { PressRecord, PressRequest, PressSpot, PressVersion } from "~~/shared/types/press";

export const $press = defineStore(() => {
  const { book: books, keep, read } = useApiBook(api.press.book);
  const { run: send } = useAction(api.press.send);
  const { run: ask } = useAction(api.press.other);

  const readEach = useKeyReads("press.changed", (keys) => Promise.all(keys.map(read)));

  const load = (key: string): void => readEach([key]);

  const keyOf = ({ turn, card }: PressSpot): string => `${turn}:${card}`;

  const of = (spot: PressSpot): PressRecord => books.value[spot.conversation]?.records[keyOf(spot)] ?? { rows: {} };

  const versionOf = (spot: PressSpot): PressVersion => books.value[spot.conversation]?.versions[keyOf(spot)] ?? {};

  const land = (spot: PressSpot, got: Promise<PressRecord>): Promise<string | undefined> =>
    failureOf(
      async () => {
        const record = await got;
        const held = books.value[spot.conversation] ?? { records: {}, versions: {} };
        keep(spot.conversation, { ...held, records: { ...held.records, [keyOf(spot)]: record } });
      },
      (error) => failReason(error) ?? "the press did nothing",
    );

  const press = (request: PressRequest): Promise<string | undefined> => land(request, send(request));

  const askHelper = (spot: PressSpot): Promise<string | undefined> => land(spot, ask(spot));

  return { askHelper, load, of, press, versionOf };
});
