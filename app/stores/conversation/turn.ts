import { useIntervalFn, useTimeoutFn } from "@vueuse/core";
import type { TurnState } from "~~/shared/types/conversation/turn/state";
import { $busy } from "./busy.ts";
import { $presence } from "./presence.ts";

const TICK_MS = 1000;
const SETTLE_MS = 1500;
const EMPTY: TurnState = { running: [], usd: 0 };

// The bus rests after a quiet moment in a turn, so a model still writing is told apart by the registry.
export const $turn = defineStore(() => {
  const sidecar = $sidecar();
  const busy = $busy();
  const presence = $presence();

  const key = computed(() => sidecar.sessionKey ?? "");
  const { book: states, keep, read: readTurn } = useApiBook(api.conversation.turn);
  const state = computed(() => states.value[key.value] ?? EMPTY);
  const {
    clear: clearWorked,
    data: worked,
    refresh: readWorked,
  } = useApi(() => (key.value ? api.conversation.worked(key.value) : undefined), {
    default: () => [],
    immediate: false,
  });
  const { run: stopTask } = useAction(api.background.stop);
  const now = ref(Date.now());

  const session = computed(() => sidecar.sessionOf(key.value));
  const running = computed(() => (presence.isOffline ? [] : state.value.running));
  const live = computed(() => (presence.isOffline ? undefined : state.value.live));
  const isRunning = computed(
    () => !presence.isOffline && (!!busy.keys[key.value]?.doing || session.value?.status === "busy"),
  );
  const isOpen = computed(() => isRunning.value || session.value?.status === "waiting");
  const isSettling = ref(false);
  const isCounting = computed(() => isOpen.value || isSettling.value);
  const shownWorked = computed(() => worked.value.filter((one) => !one.isOpen || !isCounting.value));

  const read = async (): Promise<void> => {
    if (key.value) await readTurn(key.value);
  };

  watch([key, state] as const, ([at, next], [was, before]) => {
    if (at !== was) return;
    const isNewEnd = next.endedAt !== before.endedAt;
    const hasEnded = next.running.length < before.running.length;
    if (isNewEnd || hasEnded) void readWorked();
  });

  const { pause, resume } = useIntervalFn(() => (now.value = Date.now()), TICK_MS, { immediate: false });

  const { start: settle } = useTimeoutFn(
    async () => {
      await readWorked();
      isSettling.value = false;
    },
    SETTLE_MS,
    { immediate: false },
  );

  const reread = (): void => {
    clearWorked();
    void read();
    void readWorked();
  };

  watch(key, reread, { immediate: true });

  const rewound = (at: { key: string }): void => {
    if (at.key === key.value) reread();
  };

  watch(
    () => isOpen.value || running.value.length > 0,
    (isTicking) => {
      now.value = Date.now();
      if (isTicking) resume();
      else pause();
    },
    { immediate: true },
  );

  watch(isOpen, (isNow) => {
    if (isNow) return;
    isSettling.value = true;
    settle();
  });

  const stop = async (id: string): Promise<string | undefined> => {
    const { deny } = await stopTask({ id, key: key.value }).catch((error: unknown) => ({
      deny: failReason(error) ?? "It did not stop",
    }));
    await read();
    return deny;
  };

  return {
    hear: keep,
    isCounting,
    isRunning,
    live,
    now,
    rewound,
    running,
    shownWorked,
    state,
    stop,
  };
});
