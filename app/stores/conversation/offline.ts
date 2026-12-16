import { useIntervalFn } from "@vueuse/core";
import type { Confirmed, OfflineStates } from "~~/shared/types/channel";

const WATCH_MS = 3000;

export const $offline = defineStore(() => {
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

  // Each press hands its failure back as a sentence, for the card that holds the button to show.
  const press = async (named: string, key: string): Promise<string | undefined> => {
    let failure: string | undefined;
    const got = await $fetch<Confirmed>(`/api/tasks/${encodeURIComponent(named)}/offline`, {
      method: "POST",
      body: { key },
    }).catch((error: unknown) => {
      failure = withNextStep(failLine(error, "Could not take it offline"), "Press Take offline again in a moment.");
      return undefined;
    });
    if (got) await sync(named);
    return failure;
  };

  const keepOnline = async (named: string, key: string): Promise<string | undefined> => {
    let failure: string | undefined;
    await $fetch(`/api/tasks/${encodeURIComponent(named)}/offline`, { method: "DELETE", body: { key } }).catch(
      (error: unknown) => {
        failure = withNextStep(failLine(error, "It is still held"), "Press Keep online again in a moment.");
      },
    );
    await sync(named);
    return failure;
  };

  return { keepOnline, press, states, sync };
});
