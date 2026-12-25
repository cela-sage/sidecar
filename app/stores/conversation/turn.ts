import { useIntervalFn, useTimeoutFn } from "@vueuse/core";
import { omit } from "es-toolkit";
import type { BoardItem, BoardStatus, TeamBoard, TurnState } from "~~/shared/types/board";
import { $busy } from "./busy.ts";
import { $presence } from "./presence.ts";

const POLL_MS = 1000;
const SETTLE_MS = 1500;
const EMPTY: TurnState = { board: [], running: [], usd: 0 };

export interface TurnMarkOptions {
  id: string;
  status: BoardStatus;
  on?: string;
}

// The bus rests after a quiet moment in a turn, so a model still writing is told apart by the registry.
export const $turn = defineStore(() => {
  const sidecar = $sidecar();
  const busy = $busy();
  const presence = $presence();
  const { list } = $board();

  const key = computed(() => sidecar.sessionKey ?? "");
  const {
    clear: clearTurn,
    data: state,
    refresh: readTurn,
  } = useApi(() => (key.value ? api.conversation.turn(key.value) : undefined), {
    default: () => EMPTY,
    immediate: false,
  });
  const {
    clear: clearWorked,
    data: worked,
    refresh: readWorked,
  } = useApi(() => (key.value ? api.conversation.worked(key.value) : undefined), {
    default: () => [],
    immediate: false,
  });
  const { run: stopTask } = useAction(api.background.stop);
  const { run: saveMark } = useAction(api.board.mark);
  const marking = ref<Record<string, BoardStatus>>({});
  const isWhole = ref(false);
  const now = ref(Date.now());

  const session = computed(() => sidecar.sessionOf(key.value));
  const marked = <T extends BoardItem>(item: T, on: string): T => ({
    ...item,
    status: marking.value[`${on}:${item.id}`] ?? item.status,
  });
  const board = computed<BoardItem[]>(() => state.value.board.map((item) => marked(item, key.value)));
  const teamSlug = computed(() => {
    const seat = session.value?.seat;
    if (!Seated.isTeamRole(seat) || !seat?.team) return undefined;
    const meta = Tasks.of(sidecar.catalogue).find((one) => one.slug.toLowerCase() === seat.team);
    return meta && Workstreams.isTeam(meta.task) ? meta.slug : undefined;
  });
  const team = computed<TeamBoard | undefined>(() => {
    if (!teamSlug.value) return undefined;
    const held = list.all[teamSlug.value] ?? { slug: teamSlug.value, tasks: [] };
    return { ...held, tasks: held.tasks.map((item) => marked(item, held.lead ?? "")) };
  });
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
    const before = state.value;
    const next = await readTurn();
    if (!next) return;
    const isNewEnd = next.endedAt !== before.endedAt;
    const hasEnded = next.running.length < before.running.length;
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
      clearTurn();
      clearWorked();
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

  watch(isOpen, (isNow) => {
    void read();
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

  // A read already on its way when the press came would put the row back, so the press holds it until its own read.
  const mark = async ({ id, status, on = key.value }: TurnMarkOptions): Promise<string | undefined> => {
    const held = `${on}:${id}`;
    marking.value = { ...marking.value, [held]: status };
    try {
      await saveMark({ id, key: on, status });
      return undefined;
    } catch (error) {
      return failReason(error) ?? "The mark did not save";
    } finally {
      await Promise.all([read(), list.read()]);
      if (marking.value[held] === status) marking.value = omit(marking.value, [held]);
    }
  };

  return { board, isCounting, isRunning, isWhole, live, mark, now, running, shownWorked, state, stop, team };
});
