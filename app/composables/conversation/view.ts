import { until } from "@vueuse/core";
import type { ComputedRef, Ref, ShallowRef } from "vue";
import type { MascotState } from "~/utils/conversation/turn/phase";
import type { Maybe, MaybeComputed } from "~/composables/conversation/list";
import { createReader, type ConversationReader } from "~/composables/conversation/reader";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";

const BUSY_LOAD_MS = 2_000;

export interface Conversation {
  /** What the mascot acts out: the newest tool call, or thinking while nothing has come back yet. */
  mascot: ComputedRef<MascotState>;
  step: MaybeComputed<string>;
  phase: ComputedRef<string>;
  stream: ShallowRef<ConversationTurn[]>;
  results: ShallowRef<Map<string, ConversationTurn>>;
  model: Maybe<string>;
  effort: Maybe<string>;
  mode: Maybe<string>;
  /** The snapshot has been read and replayed, so `step` and `phase` describe the open call and not an empty start. */
  isReplayed: Ref<boolean>;
  hasOlder: ComputedRef<boolean>;
  isLoadingOlder: Ref<boolean>;
  older: () => Promise<boolean>;
}

interface ConversationPage {
  before?: number;
  offset: number;
  turns: unknown[];
}

const read = (reader: ConversationReader, rows: unknown[]): void => {
  for (const row of rows) {
    const turn = asTurn(row);
    if (turn) reader.append(turn);
  }
};

export const useConversation = (keyOf: () => string | undefined): Conversation => {
  const sc = useSidecar();
  const busy = $busy();
  const session = computed(() => sc.sessions.value.find((one) => one.key === keyOf()));
  const reader = createReader();
  const isReplayed = ref(false);
  const before = ref<number>();
  const isLoadingOlder = ref(false);
  const hasOlder = computed(() => !!before.value);

  let since = 0;
  let source: EventSource | undefined;
  let ticket = 0;

  const disconnect = (): void => {
    source?.close();
    source = undefined;
  };

  const routeOf = (key: string): string => `/api/sessions/${encodeURIComponent(key)}/conversation`;

  const listen = (key: string): void => {
    disconnect();
    const stream = Stream.open(`/api/sessions/${encodeURIComponent(key)}/stream?since=${since}`);
    source = stream;
    stream.addEventListener("turn", (event: MessageEvent<string>) => {
      const turn = parseTurn(event.data);
      if (turn) reader.append(turn);
    });
  };

  // A replay can leave a call dangling on the live-stream timers; settle now so reload skips the flash.
  // An unreadable snapshot leaves the mascot at rest rather than acting out a guess.
  const follow = async (key?: string): Promise<void> => {
    const mine = ++ticket;
    disconnect();
    reader.reset();
    since = 0;
    before.value = undefined;
    isLoadingOlder.value = false;
    isReplayed.value = false;
    if (!key) return;
    const page = await $fetch<ConversationPage>(routeOf(key), { query: { page: "newest" } }).catch(() => undefined);
    await until(() => busy.isLoaded).toBe(true, { timeout: BUSY_LOAD_MS });
    if (mine !== ticket) return;
    if (!page) {
      isReplayed.value = true;
      return;
    }
    since = page.offset;
    before.value = page.before;
    read(reader, page.turns);
    if (!busy.keys[key]?.doing && session.value?.status !== "busy") reader.settle();
    isReplayed.value = true;
    listen(key);
  };

  const older = async (): Promise<boolean> => {
    const key = keyOf();
    const cursor = before.value;
    if (!key || !cursor || isLoadingOlder.value) return false;
    const mine = ticket;
    isLoadingOlder.value = true;
    const page = await $fetch<ConversationPage>(routeOf(key), { query: { before: cursor } }).catch(() => undefined);
    if (mine !== ticket) return false;
    isLoadingOlder.value = false;
    if (!page) return false;
    const earlier = createReader();
    read(earlier, page.turns);
    earlier.settle();
    reader.prepend(earlier);
    before.value = page.before;
    return true;
  };

  useEvents().on("conversation.rewound", ({ data }) => {
    if (data.key === keyOf()) void follow(data.key);
  });

  useEvents().on("message.landed", ({ data, at }) => {
    const key = keyOf();
    if (data.key !== key) return;
    const isRunning = !!busy.keys[key]?.doing || session.value?.status === "busy";
    reader.receive({ ...data, at: Date.parse(at), isRunning });
  });

  onMounted(() => {
    watch(keyOf, (key) => void follow(key), { immediate: true });
    watch(
      () => session.value?.status,
      (now, previous) => {
        if (previous === "busy" && now !== "busy") reader.settle();
      },
    );
    onScopeDispose(() => {
      ticket += 1;
      disconnect();
    });
  });

  return {
    effort: reader.effort,
    hasOlder,
    isLoadingOlder,
    isReplayed,
    mascot: reader.mascot,
    mode: reader.mode,
    model: reader.model,
    older,
    phase: reader.phase,
    results: reader.results,
    step: reader.step,
    stream: reader.stream,
  };
};
