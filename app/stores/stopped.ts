import { useDebounceFn } from "@vueuse/core";
import type { StoppedResult, StoppedRow } from "~~/shared/types/stopped";
import type { StoppedBatch } from "~/utils/notice-cards";

const KEPT_MS = 3000;
const SETTLE_MS = 400;

export const $stopped = defineStore(() => {
  const chrome = useChrome();
  const rows = ref<StoppedRow[]>([]);
  const batch = ref<StoppedBatch>();
  const answered = ref<Record<string, { at: number; result: StoppedResult }>>({});
  let timer: ReturnType<typeof setTimeout> | undefined;

  const load = async (): Promise<void> => {
    const got = await $fetch<StoppedRow[]>("/api/stopped").catch(() => undefined);
    if (!got) return;
    rows.value = got;
    const kept = batch.value;
    if (kept && !kept.isSending && Object.values(kept.results).some((one) => one.why === "failed")) {
      const open = kept.rows.filter((one) => got.some((now) => now.key === one.key));
      if (!open.length) batch.value = undefined;
    }
  };

  const hear = useDebounceFn(load, SETTLE_MS);

  const press = async (pressed: StoppedRow[]): Promise<void> => {
    if (!pressed.length || batch.value?.isSending) return;
    clearTimeout(timer);
    batch.value = { total: pressed.length, rows: pressed, results: {}, isSending: true };
    const got = await $fetch<StoppedResult[]>("/api/stopped/continue", {
      method: "POST",
      body: { keys: pressed.map((one) => one.key) },
    }).catch((error: unknown) => {
      chrome.toast(failReason(error) ?? "Could not send continue", "destructive");
      return undefined;
    });
    if (!got) {
      batch.value = undefined;
      return;
    }
    const results = Object.fromEntries(got.map((one) => [one.key, one]));
    batch.value = { total: pressed.length, rows: pressed, results, isSending: false };
    answered.value = {
      ...answered.value,
      ...Object.fromEntries(
        pressed.flatMap((one) => (results[one.key] ? [[one.key, { at: one.at, result: results[one.key]! }]] : [])),
      ),
    };
    if (!got.some((one) => one.why === "failed")) timer = setTimeout(() => (batch.value = undefined), KEPT_MS);
    await load();
  };

  const clear = (): void => {
    clearTimeout(timer);
    batch.value = undefined;
  };

  return { answered, batch, clear, hear, load, press, rows };
});
