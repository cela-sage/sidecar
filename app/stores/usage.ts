import { useDocumentVisibility, useEventListener, useEventSource } from "@vueuse/core";
import { Json } from "~~/lib/json";
import type { Topics } from "~~/shared/types/events";
import type { SessionUsage } from "~~/shared/types/usage";
import { PlanHeld } from "~~/shared/utils/rate-limits";

const RETRY_MS = 2000;

export const $usage = defineStore(() => {
  const sidecar = $sidecar();
  const { draft } = $composer();
  const { list } = $command();
  const reading = ref<string>();

  // A reading drops the parts until they are asked for again, so an open panel keeps the ones it shows until then.
  const keepingParts = (key: string, usage: SessionUsage): SessionUsage => {
    const breakdown = reading.value === key ? held.value[key]?.breakdown : undefined;
    return { ...filled({ breakdown }), ...usage };
  };

  const { book: held, read: load } = useApiBook(async (key: string) => {
    const usage = await api.usage.of(key, { hasBreakdown: reading.value === key });
    return usage && keepingParts(key, usage);
  });

  const visibility = useDocumentVisibility();

  const watching = (): string | undefined =>
    visibility.value === "visible" ? Stream.at("/api/usage/stream") : undefined;

  const { data } = useEventSource(watching, [], {
    autoReconnect: { delay: RETRY_MS },
    serializer: { read: (raw) => Json.parse(PlanHeld, raw) },
  });
  const plan = computed(() => data.value ?? { limits: [] });

  const { run: tellLooked } = useAction(api.usage.looked);
  const looked = (): void =>
    void tellLooked().catch((error: unknown) => console.error("[usage] could not ask for the limits", error));
  useEventListener(window, "focus", looked);

  const shown = computed(() => [
    ...new Set([sidecar.sessionKey, draft.key].flatMap((key) => (key && !Unsaid.is(key) ? [key] : []))),
  ]);
  const of = (key: string): SessionUsage | undefined => held.value[key];

  const heard = ({ key }: Topics["usage.changed"]): void => {
    if (shown.value.includes(key) || held.value[key]) void load(key);
  };

  const reload = async (): Promise<void> => {
    await Promise.all(shown.value.map(load));
  };

  const read = (key: string): void => {
    if (Unsaid.is(key)) return;
    reading.value = key;
    void load(key);
  };

  const release = (key: string): void => {
    if (reading.value === key) reading.value = undefined;
  };

  const compact = (key: string, focus: string): Promise<unknown> =>
    list.run({ key, command: { name: "compact", args: focus.trim() } });

  watch(
    shown,
    (keys, before = []) => {
      for (const key of keys) if (!before.includes(key)) void load(key);
    },
    { immediate: true },
  );

  return { compact, heard, load, looked, of, plan, read, release, reload };
});
