import type { Topics } from "~~/shared/types/events";
import type { Busy } from "~~/shared/utils/conversation/busy";

export const $busy = defineStore(() => {
  const keys = ref<Record<string, Busy>>({});
  const isLoaded = ref(false);

  const load = async (): Promise<void> => {
    keys.value = await $fetch<Record<string, Busy>>("/api/sessions/busy").catch(() => keys.value);
    isLoaded.value = true;
  };

  const heard = ({ key, doing, asking, compacting, acting }: Topics["conversation.changed"]): void => {
    keys.value = {
      ...keys.value,
      [key]: { doing, asking, ...(compacting ? { compacting } : {}), ...(acting ? { acting } : {}) },
    };
  };

  return { heard, isLoaded, keys, load };
});
