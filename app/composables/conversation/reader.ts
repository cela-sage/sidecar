import { useTimeoutFn } from "@vueuse/core";
import type { ComputedRef, ShallowRef } from "vue";
import type { MascotState } from "~/utils/conversation/turn/phase";
import type { Maybe, MaybeComputed } from "~/composables/conversation/list";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";

const ECHO_MS = 60_000;
const LONG_MS = 10_000;
const RECEIPT_MS = 5_000;

// The row can land long after its receipt, once the turn reads it or a fresh turn runs it, but never before it was sent.
const isReceiptOf = (receipt: ConversationTurn, row: ConversationTurn): boolean =>
  receipt.text === row.text && row.at > receipt.at - RECEIPT_MS;

export interface ConversationReceipt {
  text: string;
  at: number;
  via?: "channel";
  isRunning: boolean;
}

export interface ConversationReader {
  append: (turn: ConversationTurn) => void;
  effort: Maybe<string>;
  mascot: ComputedRef<MascotState>;
  mode: Maybe<string>;
  model: Maybe<string>;
  phase: ComputedRef<string>;
  prepend: (older: ConversationReader) => void;
  receive: (said: ConversationReceipt) => void;
  reset: () => void;
  results: ShallowRef<Map<string, ConversationTurn>>;
  settle: () => void;
  step: MaybeComputed<string>;
  stream: ShallowRef<ConversationTurn[]>;
  turns: () => ConversationTurn[];
}

// One reader replays one run of turns in order, so an older page is read by its own reader and then goes in above.
export const createReader = (): ConversationReader => {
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
  const doing = ref<ConversationTurn>();
  const awaiting = ref(false);
  const wrote = ref(false);
  const long = ref(false);
  const mascot = computed(() =>
    doingOf({ turn: doing.value, awaiting: awaiting.value, wrote: wrote.value, long: long.value }),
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
  let candidate: ConversationTurn | undefined;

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

  // Claude Code can run a mid-turn message as a fresh turn instead, so no receipt stays queued past its turn.
  const release = (): void => {
    for (const receipt of [...received].filter((turn) => turn.queued)) {
      const { role, text, at, via } = receipt;
      const settled: ConversationTurn = { role, text, at, ...(via ? { via } : {}) };
      received.delete(receipt);
      received.add(settled);
      stream.value = stream.value.map((turn) => (turn === receipt ? settled : turn));
    }
  };

  // Nothing marks a text block final as it is written, so the newest one is only told apart once the turn is over.
  const settle = (): void => {
    rest();
    release();
    if (!candidate) return;
    const answer: ConversationTurn = { ...candidate, kind: "answer" };
    candidate = undefined;
    if (!held(answer)) land(answer);
  };

  // The transcript writes a delivery's row only when the running turn next reads it, so the mod's receipt shows it sooner, queued while a turn runs.
  const receive = ({ text, at, via, isRunning }: ConversationReceipt): void => {
    const turn: ConversationTurn = {
      role: "user",
      text,
      at,
      ...(via ? { via } : {}),
      ...(isRunning ? { queued: true } : {}),
    };
    if (turns.some((row) => row.role === "user" && !row.queued && isReceiptOf(turn, row))) return;
    received.add(turn);
    show(turn);
  };

  // The row lands where the turn read it, so its receipt gives way rather than standing in for it.
  const dropReceipt = (row: ConversationTurn): void => {
    const receipt = [...received].find((turn) => isReceiptOf(turn, row));
    if (!receipt) return;
    received.delete(receipt);
    stream.value = stream.value.filter((turn) => turn !== receipt);
  };

  // A queued or joined turn never settles the one in flight, and a compaction lands mid-turn without disturbing it.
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
      if (!turn.queued) {
        dropReceipt(turn);
        show(turn);
      }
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

  const reset = (): void => {
    turns = [];
    stream.value = [];
    results.value = new Map();
    received.clear();
    heard.clear();
    commands.clear();
    model.value = undefined;
    effort.value = undefined;
    mode.value = undefined;
    candidate = undefined;
    rest();
  };

  // A page starts on a user prompt, so nothing on it pairs with a row of the page after.
  const prepend = (older: ConversationReader): void => {
    turns = [...older.turns(), ...turns];
    stream.value = [...older.stream.value, ...stream.value];
    results.value = new Map([...older.results.value, ...results.value]);
    for (const turn of older.stream.value) repeats(turn);
  };

  return {
    append,
    effort,
    mascot,
    mode,
    model,
    phase,
    prepend,
    receive,
    reset,
    results,
    settle,
    step,
    stream,
    turns: () => turns,
  };
};
