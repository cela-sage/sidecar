import { until, useTimeoutFn } from "@vueuse/core";
import type { ComputedRef, Ref, ShallowRef } from "vue";
import type { MascotState } from "~/components/claude/mascot.vue";
import type { Maybe, MaybeComputed } from "~/composables/useSidecar";
import type { ConversationTurn } from "~/utils/conversation-turn";

const ECHO_MS = 60_000;
const LONG_MS = 10_000;
const BUSY_LOAD_MS = 2_000;
const RECEIPT_MS = 5_000;

const isReceiptOf = (receipt: ConversationTurn, row: ConversationTurn): boolean =>
  receipt.text === row.text && Math.abs(receipt.at - row.at) < RECEIPT_MS;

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
}

interface ConversationSnapshot {
  offset: number;
  turns: unknown[];
}

// Never shown, but a replayed or re-queued turn is only recognised against what already arrived.
export const useConversation = (keyOf: () => string | undefined): Conversation => {
  const sc = useSidecar();
  const busy = $busy();
  const session = computed(() => sc.sessions.value.find((one) => one.key === keyOf()));

  let turns: ConversationTurn[] = [];
  const stream = shallowRef<ConversationTurn[]>([]);
  const show = (turn: ConversationTurn): void => {
    stream.value.push(turn);
    triggerRef(stream);
  };
  const results = shallowRef(new Map<string, ConversationTurn>());
  const model = ref<string>();
  const effort = ref<string>();
  const mode = ref<string>();
  const isReplayed = ref(false);
  const doing = ref<ConversationTurn>();
  const awaiting = ref(false);
  const wrote = ref(false);
  const long = ref(false);
  const mascot = computed(() =>
    doingOf({
      turn: doing.value,
      awaiting: awaiting.value,
      wrote: wrote.value,
      long: long.value,
    }),
  );
  const step = computed(() => stepOf({ turn: doing.value, awaiting: awaiting.value }));
  const phase = computed(() => phaseOf({ turn: doing.value, awaiting: awaiting.value }));
  const ageMs = ref(0);
  const ageing = useTimeoutFn(
    () => {
      long.value = true;
    },
    ageMs,
    { immediate: false },
  );
  const open = new Map<string, number>();
  const received = new Set<ConversationTurn>();
  const heard = new Set<string>();
  const commands = commandReceipts<ConversationTurn>();

  // Timed from the call's own start and cancelled by its result, so silence in the transcript proves nothing.
  const block = (turn: ConversationTurn): void => {
    doing.value = turn;
    ageing.stop();
    long.value = !!turn.bg;
    const since = turn.ref ? open.get(turn.ref) : undefined;
    if (!long.value && since) {
      ageMs.value = Math.max(0, since + LONG_MS - Date.now());
      ageing.start();
    }
  };

  // `long` is deliberately left standing: a call that ran two minutes was long-running.
  const finish = (ref?: string): void => {
    if (!ref) return;
    open.delete(ref);
    if (ref === doing.value?.ref) ageing.stop();
  };

  let offset = 0;
  let source: EventSource | undefined;
  let ticket = 0;
  let candidate: ConversationTurn | undefined;

  const disconnect = (): void => {
    source?.close();
    source = undefined;
  };

  // A re-queued message repeats on a later slice, with replies already between the two copies.
  const held = (turn: ConversationTurn): boolean => {
    if (turns.some((row) => row.at === turn.at && row.role === turn.role && row.text === turn.text)) return true;
    return (
      turn.role === "user" &&
      turns.some((row) => row.role === "user" && row.text === turn.text && Math.abs(turn.at - row.at) < ECHO_MS)
    );
  };

  const rest = (): void => {
    doing.value = undefined;
    awaiting.value = false;
    wrote.value = false;
    long.value = false;
    open.clear();
    ageing.stop();
  };

  // Runs stay out of `turns`, so a replay of one is recognised here instead.
  const repeats = (turn: ConversationTurn): boolean => {
    if (turn.kind !== "acting" && turn.kind !== "narration" && turn.kind !== "thinking") return false;
    const key = `${turn.at}|${turn.kind}|${turn.ref ?? turn.text}`;
    if (heard.has(key)) return true;
    heard.add(key);
    return false;
  };

  // The answer is the narration it ends as, so it takes that row's place instead of adding a second one.
  const land = (answer: ConversationTurn): void => {
    turns.push(answer);
    const at = stream.value.findIndex(
      (row) => row.kind === "narration" && row.at === answer.at && row.text === answer.text,
    );
    if (at < 0) {
      show(answer);
      return;
    }
    stream.value[at] = answer;
    triggerRef(stream);
  };

  // Nothing marks a text block final as it is written, so the newest one is only told apart once the turn is over.
  const settle = (): void => {
    rest();
    if (!candidate) return;
    const answer: ConversationTurn = { ...candidate, kind: "answer" };
    candidate = undefined;
    if (!held(answer)) land(answer);
  };

  // The transcript writes a delivery's row only when the running turn next reads it, so the mod's receipt shows it sooner.
  const receive = ({ text, at, via }: { text: string; at: number; via?: "channel" }): void => {
    const turn: ConversationTurn = { role: "user", text, at, ...(via ? { via } : {}) };
    if (turns.some((row) => row.role === "user" && !row.queued && isReceiptOf(turn, row))) return;
    received.add(turn);
    show(turn);
  };

  const takeReceipt = (row: ConversationTurn): boolean => {
    const receipt = [...received].find((turn) => isReceiptOf(turn, row));
    if (!receipt) return false;
    received.delete(receipt);
    const at = stream.value.indexOf(receipt);
    if (at >= 0 && row.via !== receipt.via) {
      stream.value[at] = row;
      triggerRef(stream);
    }
    return true;
  };

  // Queued means the turn it belongs to has not started and joined that it already has, so neither settles the one in flight.
  // Ahead of every answer mutation below: a compaction lands mid-turn and must not disturb them.
  const append = (turn: ConversationTurn): void => {
    if (turn.mode) mode.value = turn.mode;
    if (turn.kind === "drop") {
      turns = turns.filter((row) => !row.queued || (!!turn.text && row.text !== turn.text));
      return;
    }
    if (turn.kind === "done") {
      finish(turn.ref);
      if (turn.ref) {
        results.value.set(turn.ref, turn);
        triggerRef(results);
      }
      return;
    }
    if (turn.kind === "stop") return;
    if (turn.kind === "end") {
      settle();
      return;
    }
    if (turn.role === "user" && !turn.queued) {
      const pending = turns.findIndex((row) => row.queued && row.text === turn.text);
      if (pending >= 0) turns.splice(pending, 1);
    }
    if (held(turn)) return;
    if (turn.role === "user") {
      if (!turn.queued && !turn.joined) {
        settle();
        wrote.value = false;
      }
      if (!turn.queued && !takeReceipt(turn)) show(turn);
      awaiting.value = true;
      turns.push(turn);
      return;
    }
    if (turn.role === "system") {
      if (echoesNote(turn, turns.at(-1))) return;
      const joined = commands.join(turn, turns);
      turns.push(turn);
      if (!joined) show(turn);
      return;
    }
    if (repeats(turn)) return;
    awaiting.value = false;
    if (turn.model) {
      model.value = turn.model;
      effort.value = turn.effort;
    }
    if (turn.kind === "acting") {
      if (turn.ref) open.set(turn.ref, turn.at);
      block(turn);
      if (wroteIn(turn)) wrote.value = true;
      show(turn);
      return;
    }
    if (turn.kind === "narration" || turn.kind === "thinking") {
      block(turn);
      if (turn.kind === "narration") {
        candidate = turn;
        show(turn);
      }
      return;
    }
    candidate = undefined;
    doing.value = undefined;
    land(turn);
  };

  const listen = (key: string): void => {
    disconnect();
    const stream = Stream.open(`/api/sessions/${encodeURIComponent(key)}/stream?since=${offset}`);
    source = stream;
    stream.addEventListener("turn", (event: MessageEvent<string>) => {
      const turn = parseTurn(event.data);
      if (turn) append(turn);
    });
  };

  // A replay can leave a call dangling on the live-stream timers; settle now so reload skips the flash.
  // An unreadable snapshot leaves the mascot at rest rather than acting out a guess.
  const follow = async (key?: string): Promise<void> => {
    const mine = ++ticket;
    disconnect();
    turns = [];
    stream.value = [];
    received.clear();
    heard.clear();
    commands.clear();
    results.value = new Map();
    model.value = undefined;
    effort.value = undefined;
    mode.value = undefined;
    candidate = undefined;
    doing.value = undefined;
    awaiting.value = false;
    wrote.value = false;
    long.value = false;
    open.clear();
    ageing.stop();
    offset = 0;
    isReplayed.value = false;
    if (!key) return;
    const snap = await $fetch<ConversationSnapshot>(`/api/sessions/${encodeURIComponent(key)}/conversation`).catch(
      () => undefined,
    );
    await until(() => busy.isLoaded).toBe(true, { timeout: BUSY_LOAD_MS });
    if (mine !== ticket) return;
    if (!snap) {
      isReplayed.value = true;
      return;
    }
    offset = snap.offset;
    for (const row of snap.turns) {
      const turn = asTurn(row);
      if (turn) append(turn);
    }
    if (!busy.keys[key]?.doing && session.value?.status !== "busy") settle();
    isReplayed.value = true;
    listen(key);
  };

  useEvents().on("conversation.rewound", ({ data }) => {
    if (data.key === keyOf()) void follow(data.key);
  });

  useEvents().on("message.landed", ({ data, at }) => {
    if (data.key === keyOf()) receive({ ...data, at: Date.parse(at) });
  });

  onMounted(() => {
    watch(keyOf, (key) => void follow(key), { immediate: true });
    watch(
      () => session.value?.status,
      (now, before) => {
        if (before === "busy" && now !== "busy") settle();
      },
    );
    onScopeDispose(() => {
      ticket += 1;
      disconnect();
    });
  });

  return { effort, isReplayed, mascot, mode, model, phase, results, step, stream };
};
