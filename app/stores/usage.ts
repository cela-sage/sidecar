import { useDocumentVisibility, useEventSource } from "@vueuse/core";
import { Json } from "~~/lib/json";
import type { Topics } from "~~/shared/types/events";
import type { SessionUsage } from "~~/shared/types/usage";
import { RateLimits } from "~~/shared/utils/rate-limits";

const RETRY_MS = 2000;

export const $usage = defineStore(() => {
  const sc = useSidecar();
  const prompt = $prompt();
  const held = ref<Partial<Record<string, SessionUsage>>>({});
  const reading = ref<string>();
  const visibility = useDocumentVisibility();

  // Held open only while the window is on screen, which is how the server knows to keep the limits fresh.
  const watching = (): string | undefined =>
    visibility.value === "visible" ? Stream.at("/api/usage/stream") : undefined;

  const { data } = useEventSource(watching, [], {
    autoReconnect: { delay: RETRY_MS },
    serializer: { read: (raw) => Json.parse(RateLimits, raw) },
  });
  const limits = computed(() => data.value ?? []);

  const front = computed(() => held.value[sc.sessionKey.value ?? ""]);
  const isCompacting = computed(() => !!front.value?.isCompacting);

  // A reading drops the parts until they are asked for again, so an open panel keeps the ones it shows until then.
  const load = async (key: string): Promise<void> => {
    const query = reading.value === key ? { breakdown: 1 } : undefined;
    const reply = await $fetch<{ usage?: SessionUsage }>(`/api/sessions/${encodeURIComponent(key)}/usage`, {
      query,
    }).catch(() => undefined);
    if (!reply) return;
    const parts = reading.value === key ? held.value[key]?.breakdown : undefined;
    held.value = { ...held.value, [key]: reply.usage && { ...(parts ? { breakdown: parts } : {}), ...reply.usage } };
  };

  const heard = ({ key }: Topics["usage.changed"]): void => {
    if (key === sc.sessionKey.value || held.value[key]) void load(key);
  };

  const reload = async (): Promise<void> => {
    if (sc.sessionKey.value) await load(sc.sessionKey.value);
  };

  const read = (key: string): void => {
    reading.value = key;
    void load(key);
  };

  const release = (key: string): void => {
    if (reading.value === key) reading.value = undefined;
  };

  const compact = (key: string, focus: string): Promise<unknown> =>
    prompt.run({ key, command: { name: "compact", args: focus.trim() } });

  watch(
    () => sc.sessionKey.value,
    (key) => {
      if (key) void load(key);
    },
    { immediate: true },
  );

  return { compact, front, heard, isCompacting, limits, read, release, reload };
});
