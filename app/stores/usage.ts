import { useDocumentVisibility, useIntervalFn } from "@vueuse/core";
import type { Topics } from "~~/shared/types/events";
import type { RateLimit, SessionUsage } from "~~/shared/types/usage";

const LOOK_MS = 60_000;

export const $usage = defineStore(() => {
  const sc = useSidecar();
  const prompt = $prompt();
  const limits = ref<RateLimit[]>([]);
  const held = ref<Partial<Record<string, SessionUsage>>>({});
  const reading = ref<string>();
  const visibility = useDocumentVisibility();

  const front = computed(() => held.value[sc.sessionKey.value ?? ""]);
  const isCompacting = computed(() => !!front.value?.isCompacting);

  const loadPlan = async (query?: { fresh: 1 }): Promise<void> => {
    const reply = await $fetch<{ rateLimits: RateLimit[] }>("/api/usage", { query }).catch(() => undefined);
    if (reply) limits.value = reply.rateLimits;
  };

  const look = (): void => {
    if (visibility.value === "visible") void loadPlan({ fresh: 1 });
  };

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
    void loadPlan();
    if (key === sc.sessionKey.value || held.value[key]) void load(key);
  };

  const reload = async (): Promise<void> => {
    await loadPlan();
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

  useIntervalFn(look, LOOK_MS);
  watch(visibility, look, { immediate: true });
  watch(
    () => sc.sessionKey.value,
    (key) => {
      if (key) void load(key);
    },
    { immediate: true },
  );

  return { compact, front, heard, isCompacting, limits, read, release, reload };
});
