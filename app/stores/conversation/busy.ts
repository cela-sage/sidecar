import type { Topics } from "~~/shared/types/events";

export const $busy = defineStore(() => {
  const {
    data: keys,
    isLoaded,
    refresh: load,
  } = useApi(api.conversation.busy, { default: () => ({}), immediate: false });

  const heard = ({ key, doing, asking, compacting, acting }: Topics["conversation.changed"]): void => {
    keys.value = {
      ...keys.value,
      [key]: { doing, asking, ...(compacting ? { compacting } : {}), ...(acting ? { acting } : {}) },
    };
  };

  return { heard, isLoaded, keys, load };
});
