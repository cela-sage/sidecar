import type { PressLink, PressRecord, PressRequest, PressSpot, PressVersion } from "~~/shared/types/press";

export const $press = defineStore(() => {
  const { book: books, keep, read } = useApiBook(api.press.book);
  const { run: send } = useAction(api.press.send);
  const { run: ask } = useAction(api.press.other);

  const answering = shallowRef<PressSpot[]>([]);

  const readEach = useKeyReads("press.changed", (keys) => Promise.all(keys.map(read)));

  const load = (key: string): void => readEach([key]);

  const keyOf = ({ turn, card }: PressSpot): string => `${turn}:${card}`;

  const of = (spot: PressSpot): PressRecord => books.value[spot.conversation]?.records[keyOf(spot)] ?? { rows: {} };

  const versionOf = (spot: PressSpot): PressVersion => books.value[spot.conversation]?.versions[keyOf(spot)] ?? {};

  const linksOf = (spot: PressSpot): PressLink[] => books.value[spot.conversation]?.links[keyOf(spot)] ?? [];

  const isAnswered = (conversation: string, card: string): boolean =>
    books.value[conversation]?.records[card]?.card?.state === "done" ||
    answering.value.some((one) => one.conversation === conversation && keyOf(one) === card);

  /** The linked question answered in place of this one, known from the press on, before the server has told its agent. */
  const insteadOf = (spot: PressSpot): string | undefined =>
    linksOf(spot).find(({ card }) => isAnswered(spot.conversation, card))?.asks;

  const land = (spot: PressSpot, got: Promise<PressRecord>): Promise<string | undefined> =>
    failureOf(
      async () => {
        const record = await got;
        const held = books.value[spot.conversation] ?? { links: {}, records: {}, versions: {} };
        keep(spot.conversation, { ...held, records: { ...held.records, [keyOf(spot)]: record } });
      },
      (error) => failReason(error) ?? "the press did nothing",
    );

  const press = async (request: PressRequest): Promise<string | undefined> => {
    answering.value = [...answering.value, request];
    const failure = await land(request, send(request));
    answering.value = answering.value.filter((one) => one !== request);
    return failure;
  };

  const askHelper = (spot: PressSpot): Promise<string | undefined> => land(spot, ask(spot));

  return { askHelper, insteadOf, linksOf, load, of, press, versionOf };
});
