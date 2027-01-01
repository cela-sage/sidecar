import { useEventSource } from "@vueuse/core";

const RETRY_MS = 2000;

/** Tells Sidecar's server in which chats words wait to be sent, for as long as this stream is open. */
export const useDraftsTold = (): void => {
  const { draft } = $composer();
  const query = computed(() => draft.keys.map((key) => `key=${key}`).join("&"));
  const url = computed(() => (query.value ? Stream.at(`/api/drafts/stream?${query.value}`) : undefined));
  useEventSource(url, [], { autoReconnect: { delay: RETRY_MS } });
};
