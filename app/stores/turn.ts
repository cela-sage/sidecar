import { useIntervalFn, useLocalStorage, useTimeoutFn } from "@vueuse/core";
import type { BoardItem, BoardStatus, TurnState, WorkedTurn } from "~~/shared/types/turn";

const POLL_MS = 1000;
const SETTLE_MS = 1500;
const EMPTY: TurnState = { board: [], running: [], usd: 0 };

export const $turn = defineStore(() => {
  const sc = useSidecar();
  const busy = $busy();
  const presence = $presence();

  const key = computed(() => sc.sessionKey.value ?? "");
  const state = shallowRef<TurnState>(EMPTY);
  const worked = shallowRef<WorkedTurn[]>([]);
  const marking = ref<Record<string, BoardStatus>>({});
  const isFolded = useLocalStorage("sc:board-folded", false);
  const isWhole = ref(false);
  const now = ref(Date.now());

  const session = computed(() => sc.sessions.value.find((one) => one.key === key.value));
  const board = computed<BoardItem[]>(() =>
    state.value.board.map((item) => ({ ...item, status: marking.value[item.id] ?? item.status })),
  );
  const running = computed(() => (presence.isOffline ? [] : state.value.running));
  const live = computed(() => (presence.isOffline ? undefined : state.value.live));
  // The bus rests after a quiet moment in a turn, so a model still writing is told apart by the registry.
  const isRunning = computed(
    () => !presence.isOffline && (!!busy.keys[key.value]?.doing || session.value?.status === "busy"),
  );
  const isOpen = computed(() => isRunning.value || session.value?.status === "waiting");
  const isSettling = ref(false);
  const shownWorked = computed(() => worked.value.filter((one) => !one.isOpen || !(isOpen.value || isSettling.value)));

  const readWorked = async (): Promise<void> => {
    const asked = key.value;
    if (!asked) return;
    const rows = await $fetch<WorkedTurn[]>(`/api/sessions/${encodeURIComponent(asked)}/worked`).catch(() => undefined);
    if (rows && asked === key.value) worked.value = rows;
  };

  const read = async (): Promise<void> => {
    const asked = key.value;
    if (!asked) return;
    const next = await $fetch<TurnState>(`/api/sessions/${encodeURIComponent(asked)}/turn`).catch(() => undefined);
    if (!next || asked !== key.value) return;
    const isNewEnd = next.endedAt !== state.value.endedAt;
    const hasEnded = next.running.length < state.value.running.length;
    state.value = next;
    if (isNewEnd || hasEnded) void readWorked();
  };

  const { pause, resume } = useIntervalFn(
    () => {
      now.value = Date.now();
      void read();
    },
    POLL_MS,
    { immediate: false },
  );

  const { start: settle } = useTimeoutFn(
    async () => {
      void read();
      await readWorked();
      isSettling.value = false;
    },
    SETTLE_MS,
    { immediate: false },
  );

  watch(
    key,
    () => {
      state.value = EMPTY;
      worked.value = [];
      marking.value = {};
      isWhole.value = false;
      void read();
      void readWorked();
    },
    { immediate: true },
  );

  watch(
    () => isOpen.value || running.value.length > 0,
    (isTicking) => {
      now.value = Date.now();
      if (isTicking) resume();
      else pause();
    },
    { immediate: true },
  );

  // The mod says a turn is over before the transcript writes its end, so its row stays hidden until the settling read.
  watch(isOpen, (isNow) => {
    void read();
    if (isNow) return;
    isSettling.value = true;
    settle();
  });

  const fold = (): void => {
    isFolded.value = !isFolded.value;
  };

  const stop = async (id: string): Promise<string | undefined> => {
    const { deny } = await $fetch<{ deny?: string }>(
      `/api/sessions/${encodeURIComponent(key.value)}/background/${encodeURIComponent(id)}/stop`,
      { method: "POST" },
    ).catch((error: unknown) => ({ deny: failReason(error) ?? "It did not stop" }));
    await read();
    return deny;
  };

  // A read already on its way when the press came would put the row back, so the press holds it until its own read.
  const mark = async (id: string, status: BoardStatus): Promise<string | undefined> => {
    marking.value = { ...marking.value, [id]: status };
    const deny = await $fetch(`/api/sessions/${encodeURIComponent(key.value)}/board/${encodeURIComponent(id)}`, {
      method: "POST",
      body: { status },
    }).then(
      () => undefined,
      (error: unknown) => failReason(error) ?? "The mark did not save",
    );
    await read();
    if (marking.value[id] === status) marking.value = Object.fromEntries(Object.entries(marking.value).filter(([one]) => one !== id));
    return deny;
  };

  return { board, fold, isFolded, isRunning, isWhole, live, mark, now, running, shownWorked, state, stop };
});
