import { until } from "@vueuse/core";
import type { ComputedRef, Ref, ShallowRef } from "vue";
import type { TurnState } from "~~/shared/types/conversation/turn/state";
import type { MascotState } from "~/utils/conversation/turn/phase";
import type { Maybe } from "~/composables/conversation/list";
import { createReader, type ConversationReader } from "~/composables/conversation/reader";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";

const BUSY_LOAD_MS = 2_000;

export interface Conversation {
  /** What the mascot acts out: the newest tool call, or thinking while nothing has come back yet. */
  mascot: ComputedRef<MascotState>;
  /** Asked, with nothing back yet. */
  isAwaiting: Readonly<Ref<boolean>>;
  /** More was said than is shown yet, since the server lets the messages of a burst in one by one. */
  isBehind: Ref<boolean>;
  stream: ShallowRef<ConversationTurn[]>;
  /** The blocks of the reply as it is being written, after everything said. */
  writing: ShallowRef<ConversationTurn[]>;
  results: ShallowRef<Map<string, ConversationTurn>>;
  model: Maybe<string>;
  effort: Maybe<string>;
  mode: Maybe<string>;
  /** The snapshot has been read and replayed, so `mascot` acts out the open call and not an empty start. */
  isReplayed: Ref<boolean>;
  hasOlder: ComputedRef<boolean>;
  older: () => Promise<boolean>;
}

const read = (reader: ConversationReader, rows: unknown[]): void => {
  for (const row of rows) {
    const turn = asTurn(row);
    if (turn) reader.append(turn);
  }
};

export const useConversation = (keyOf: () => string | undefined): Conversation => {
  const sidecar = $sidecar();
  const { busy, turn } = $conversation();
  const session = computed(() => sidecar.sessionOf(keyOf()));
  const reader = createReader();
  const isBehind = ref(false);
  const isReplayed = ref(false);
  const before = ref<number>();
  const { run: readNewest } = useAction(api.conversation.newest);
  const { run: readOlder } = useAction(api.conversation.older);
  let isLoadingOlder = false;
  const hasOlder = computed(() => !!before.value);

  let source: EventSource | undefined;
  let ticket = 0;

  const disconnect = (): void => {
    source?.close();
    source = undefined;
    isBehind.value = false;
  };

  const listen = (key: string, cursor: string): void => {
    disconnect();
    const stream = Stream.open(`/api/sessions/${encodeURIComponent(key)}/stream?since=${cursor}`);
    source = stream;
    stream.addEventListener("turns", ({ data }: MessageEvent<string>) => {
      for (const turn of turnsIn(data)) reader.append(turn);
    });
    stream.addEventListener("written", ({ data }: MessageEvent<string>) => reader.write(turnsIn(data)));
    stream.addEventListener("behind", ({ data }: MessageEvent<string>) => (isBehind.value = data === "true"));
    stream.addEventListener("state", ({ data }: MessageEvent<string>) => {
      const state: TurnState = JSON.parse(data);
      turn.hear(key, state);
    });
    stream.addEventListener("missed", () => void load(key));
  };

  // A replay can leave a call dangling on the live-stream timers; settle now so reload skips the flash.
  // An unreadable snapshot leaves the mascot at rest rather than acting out a guess, and what is on screen stays until the new one is here.
  const load = async (key: string): Promise<void> => {
    const mine = ++ticket;
    disconnect();
    const page = await readNewest(key).catch(() => undefined);
    await until(() => busy.isLoaded).toBe(true, { timeout: BUSY_LOAD_MS });
    if (mine !== ticket) return;
    isReplayed.value = true;
    if (!page) return;
    reader.reset();
    isLoadingOlder = false;
    before.value = page.before;
    read(reader, page.turns);
    if (!busy.keys[key]?.doing && session.value?.status !== "busy") reader.settle();
    listen(key, page.cursor);
  };

  const follow = async (key?: string): Promise<void> => {
    ticket += 1;
    disconnect();
    reader.reset();
    before.value = undefined;
    isLoadingOlder = false;
    isReplayed.value = false;
    if (key) await load(key);
  };

  const older = async (): Promise<boolean> => {
    const key = keyOf();
    const cursor = before.value;
    if (!key || !cursor || isLoadingOlder) return false;
    const mine = ticket;
    isLoadingOlder = true;
    const page = await readOlder(key, cursor).catch(() => undefined);
    if (mine !== ticket) return false;
    isLoadingOlder = false;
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
      () => session.value?.status === "busy" || isBehind.value,
      (isRunning) => {
        if (!isRunning) reader.settle();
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
    isAwaiting: reader.isAwaiting,
    isBehind,
    isReplayed,
    mascot: reader.mascot,
    mode: reader.mode,
    model: reader.model,
    older,
    results: reader.results,
    stream: reader.stream,
    writing: reader.writing,
  };
};
