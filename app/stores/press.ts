import type { PressRequest, PressRecord, PressRecords } from "~~/shared/types/press";

export interface PressSpotOf {
  conversation: string;
  turn: string;
  card: number;
}

export const $press = defineStore(() => {
  const events = useEvents();
  const chrome = useChrome();
  const records = shallowRef<Partial<Record<string, PressRecords>>>({});
  const asked = new Set<string>();

  const read = async (conversation: string): Promise<void> => {
    const got = await $fetch<PressRecords>("/api/presses", { query: { conversation } }).catch(() => undefined);
    if (got) records.value = { ...records.value, [conversation]: got };
  };

  const load = (conversation: string): void => {
    if (asked.has(conversation)) return;
    asked.add(conversation);
    void read(conversation);
  };

  const of = ({ conversation, turn, card }: PressSpotOf): PressRecord =>
    records.value[conversation]?.[`${turn}:${card}`] ?? { rows: {} };

  const press = async (ask: PressRequest): Promise<void> => {
    const got = await $fetch<PressRecord>("/api/presses", { method: "POST", body: ask }).catch((error: unknown) => {
      chrome.toast(failReason(error) ?? "The press did nothing", "destructive");
      return undefined;
    });
    if (!got) return;
    const held = records.value[ask.conversation] ?? {};
    records.value = { ...records.value, [ask.conversation]: { ...held, [`${ask.turn}:${ask.card}`]: got } };
  };

  events.on("press.changed", ({ data }: { data: { key: string } }) => {
    if (asked.has(data.key)) void read(data.key);
  });
  events.onReady(() => {
    for (const key of asked) void read(key);
  });

  return { load, of, press };
});
