import type { Topics } from "~~/shared/types/events";

export const $seen = defineStore(() => {
  const {
    data: keys,
    isLoaded,
    refresh: load,
  } = useApi(api.conversation.unseen, { default: () => ({}), immediate: false });
  const { run: markSeen } = useAction(api.conversation.see);

  const heard = ({ key, unseen }: Topics["conversation.unseen"]): void => {
    const { [key]: _, ...rest } = keys.value;
    keys.value = unseen ? { ...rest, [key]: unseen } : rest;
  };

  // Gone at once, because the event that confirms it comes a round trip later.
  const see = async (key: string): Promise<void> => {
    const unseen = keys.value[key];
    if (!unseen) return;
    heard({ key });
    await markSeen(key, unseen.endedAt).catch(load);
  };

  return { heard, isLoaded, keys, load, see };
});
