import type { Topics } from "~~/shared/types/events";

export const $folds = defineStore(() => {
  const keys = ref<Record<string, string[]>>({});
  const isLoaded = ref(false);

  // The chat waits for this, so a request that fails or never answers must still let it draw.
  const load = async (): Promise<void> => {
    keys.value = await $fetch<Record<string, string[]>>("/api/sessions/folds", { timeout: 8000 }).catch(() => keys.value);
    isLoaded.value = true;
  };

  const heard = ({ key, ids }: Topics["conversation.folded"]): void => {
    const { [key]: _, ...rest } = keys.value;
    keys.value = ids.length ? { ...rest, [key]: ids } : rest;
  };

  const has = (key: string, id: string): boolean => !!keys.value[key]?.includes(id);

  // Applied at once, because the event that confirms it comes a round trip later.
  const set = async ({ key, id, isHidden }: { key: string; id: string; isHidden: boolean }): Promise<void> => {
    const held = keys.value[key] ?? [];
    heard({ key, ids: isHidden ? [...new Set([...held, id])] : held.filter((one) => one !== id) });
    await $fetch(`/api/sessions/${encodeURIComponent(key)}/fold`, { body: { id, isHidden }, method: "POST" }).catch(load);
  };

  void load();

  return { has, heard, isLoaded, keys, load, set };
});
