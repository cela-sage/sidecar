import { useDocumentVisibility } from "@vueuse/core";
import type { Topics } from "~~/shared/types/events";

export const $seen = defineStore(() => {
  const sidecar = $sidecar();
  const task = $task();
  const visibility = useDocumentVisibility();
  const {
    data: keys,
    isLoaded,
    refresh: load,
  } = useApi(api.conversation.unseen, { default: () => ({}), immediate: false });
  const { run: markSeen } = useAction(api.conversation.see);

  const heard = ({ key, endedAt }: Topics["conversation.unseen"]): void => {
    const { [key]: _, ...rest } = keys.value;
    keys.value = endedAt ? { ...rest, [key]: endedAt } : rest;
  };

  // Gone at once, because the event that confirms it comes a round trip later.
  const see = async (key: string): Promise<void> => {
    const endedAt = keys.value[key];
    if (!endedAt) return;
    heard({ key });
    await markSeen(key, endedAt).catch(load);
  };

  const inFront = computed(() => [
    ...(task.slug ? [] : [sidecar.sessionKey]),
    ...($project().lead.isHearing ? [$project().lead.key] : []),
  ]);

  watchEffect(() => {
    if (visibility.value !== "visible") return;
    for (const key of inFront.value) if (key) void see(key);
  });

  return { heard, isLoaded, keys, load };
});
