import { useDocumentVisibility, useIntervalFn } from "@vueuse/core";
import type { Topics } from "~~/shared/types/events";
import type { RateLimit } from "~~/shared/types/usage";

const LOOK_MS = 60_000;

export const $usage = defineStore(() => {
  const sc = useSidecar();
  const prompt = $prompt();
  const limits = ref<RateLimit[]>([]);
  const reading = ref<string>();
  const { run: readPlan } = useAction(api.usage.plan);
  const { book: held, read: load } = useApiBook((key) => api.usage.of(key, { hasBreakdown: reading.value === key }));
  const visibility = useDocumentVisibility();

  const front = computed(() => held.value[sc.sessionKey.value ?? ""]);
  const isCompacting = computed(() => !!front.value?.isCompacting);

  const loadPlan = async ({ isFresh = false } = {}): Promise<void> => {
    limits.value = await readPlan({ isFresh }).catch(() => limits.value);
  };

  const look = (): void => {
    if (visibility.value === "visible") void loadPlan({ isFresh: true });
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
