import { useIntervalFn } from "@vueuse/core";
import type { Confirmed, OfflineStates } from "~~/shared/types/channel";

const WATCH_MS = 3000;

export const $offline = defineStore(() => {
  const chrome = useChrome();
  const states = ref<OfflineStates>({ going: [], held: [], kept: {}, refused: {} });
  let slug = "";

  const load = async (): Promise<void> => {
    if (!slug) return;
    const got = await $fetch<OfflineStates>(`/api/tasks/${encodeURIComponent(slug)}/offline`).catch(() => undefined);
    if (got) states.value = got;
  };

  const watching = useIntervalFn(() => void load(), WATCH_MS, { immediate: false });
  watch(
    () => states.value.going.length + states.value.held.length,
    (open) => (open ? watching.resume() : watching.pause()),
  );

  const sync = (named: string): Promise<void> => {
    slug = named;
    return load();
  };

  const press = async (named: string, key: string): Promise<void> => {
    const got = await $fetch<Confirmed>(`/api/tasks/${encodeURIComponent(named)}/offline`, {
      method: "POST",
      body: { key },
    }).catch((error: unknown) => {
      chrome.toast(failReason(error) ?? "Could not take it offline", "destructive");
      return undefined;
    });
    if (got) await sync(named);
  };

  const keepOnline = async (named: string, key: string): Promise<void> => {
    await $fetch(`/api/tasks/${encodeURIComponent(named)}/offline`, { method: "DELETE", body: { key } }).catch(
      (error: unknown) =>
        chrome.toast(failReason(error) ?? "It is still held, so try again in a moment", "destructive"),
    );
    await sync(named);
  };

  return { keepOnline, press, states, sync };
});
