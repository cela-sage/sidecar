import type { ComputedRef, Ref, ShallowRef } from "vue";
import type { MascotState } from "~/utils/conversation/turn/phase";
import { useCallAge } from "~/composables/conversation/call-age";
import type { Maybe } from "~/composables/conversation/list";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import { createClosing } from "~~/shared/utils/conversation";

const ECHO_MS = 60_000;
const RECEIPT_MS = 5_000;

// The row can land long after its receipt, once the turn reads it or a fresh turn runs it, but never before it was sent.
const isReceiptOf = (receipt: ConversationTurn, row: ConversationTurn): boolean =>
  receipt.text === row.text && row.at > receipt.at - RECEIPT_MS;

type Kind = NonNullable<ConversationTurn["kind"]>;

const WRITTEN_AS: Partial<Record<Kind, Kind>> = { answer: "narration", message: "acting" };

const isRowOf = (written: ConversationTurn, { kind, ref }: ConversationTurn): boolean =>
  written.kind === ((kind && WRITTEN_AS[kind]) ?? kind) && (kind !== "message" || written.ref === ref);

export interface ConversationReceipt {
  text: string;
  at: number;
  via?: "channel";
  isRunning: boolean;
}

export interface ConversationReader {
  append: (turn: ConversationTurn) => void;
  effort: Maybe<string>;
  /** Asked, with nothing back yet. */
  isAwaiting: Readonly<Ref<boolean>>;
  mascot: ComputedRef<MascotState>;
  mode: Maybe<string>;
  model: Maybe<string>;
  prepend: (older: ConversationReader) => void;
  receive: (said: ConversationReceipt) => void;
  reset: () => void;
  results: ShallowRef<Map<string, ConversationTurn>>;
  settle: () => void;
  stream: ShallowRef<ConversationTurn[]>;
  turns: () => ConversationTurn[];
  /** Takes the reply being written, whole each time it grows, and nothing once it is said. */
  write: (reply: ConversationTurn[]) => void;
  writing: ShallowRef<ConversationTurn[]>;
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
  const writing = shallowRef<ConversationTurn[]>([]);
  const newest = computed(() => writing.value.at(-1) ?? doing.value);
  const awaiting = ref(false);
  const wrote = ref(false);
  const age = useCallAge();
  const mascot = computed(() =>
    doingOf({ turn: newest.value, awaiting: awaiting.value, wrote: wrote.value, long: age.isLong.value }),
  );
  const received = new Set<ConversationTurn>();
  const heard = new Set<string>();
  const commands = commandReceipts<ConversationTurn>();
  const closing = createClosing<ConversationTurn>();

  const block = (turn: ConversationTurn): void => {
    doing.value = turn;
    age.follow(turn);
  };

  // A re-queued message repeats on a later slice, with replies already between the two copies.
  const held = (turn: ConversationTurn): boolean => {
    if (turn.row && turns.some(({ row }) => row === turn.row)) return true;
    return (
      turn.role === "user" &&
      turns.some((row) => row.role === "user" && row.text === turn.text && Math.abs(turn.at - row.at) < ECHO_MS)
    );
  };

  const rest = (): void => {
    doing.value = undefined;
    awaiting.value = false;
    wrote.value = false;
    age.reset();
  };

  // Runs stay out of `turns`, so a replay of one is recognised here instead.
  const repeats = (turn: ConversationTurn): boolean => {
    if (turn.kind !== "acting" && turn.kind !== "narration" && turn.kind !== "thinking") return false;
    const key = turn.row ?? `${turn.at}|${turn.ref ?? turn.text}`;
    if (heard.has(key)) return true;
    heard.add(key);
    return false;
  };

  // The answer is the narration it ends as, so it takes that row's place instead of adding a second one.
  const land = (answer: ConversationTurn): void => {
    turns.push(answer);
    const at = stream.value.findIndex(({ kind, row }) => kind === "narration" && !!row && row === answer.row);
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
      const settled: ConversationTurn = { role, text, at, ...filled({ via }) };
      received.delete(receipt);
      received.add(settled);
      stream.value = stream.value.map((turn) => (turn === receipt ? settled : turn));
    }
  };

  // Nothing marks a text block final as it is written, so the newest one is only told apart once the turn is over.
  const settle = (opener?: ConversationTurn): void => {
    rest();
    writing.value = [];
    release();
    const words = closing.take(opener);
    if (!words) return;
    const answer: ConversationTurn = { ...words, kind: "answer" };
    if (!held(answer)) land(answer);
  };

  // The transcript writes a delivery's row only when the running turn next reads it, so the mod's receipt shows it sooner, queued while a turn runs.
  const receive = ({ text, at, via, isRunning }: ConversationReceipt): void => {
    const turn: ConversationTurn = {
      role: "user",
      text,
      at,
      ...filled({ via }),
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

  const write = (reply: ConversationTurn[]): void => {
    writing.value = reply.map((turn) => ({ ...turn, isWriting: true }));
    if (reply.length) awaiting.value = false;
  };

  // A row takes the place of the words the chat saw being written, so what is on screen stays where it is.
  const written = (turn: ConversationTurn): ConversationTurn => {
    const at = writing.value.findIndex((one) => isRowOf(one, turn));
    if (at < 0) return turn;
    const begunAt = writing.value[at]?.at;
    writing.value = writing.value.slice(at + 1);
    return { ...turn, begunAt };
  };

  // A message Sidecar refused never reached the user, and the agent sends it again.
  const withdraw = (ref: string): void => {
    const isRefused = (turn: ConversationTurn): boolean => turn.kind === "message" && turn.ref === ref;
    if (!turns.some(isRefused)) return;
    turns = turns.filter((turn) => !isRefused(turn));
    stream.value = stream.value.filter((turn) => !isRefused(turn));
  };

  // A queued or joined turn never settles the one in flight, and a compaction lands mid-turn without disturbing it.
  const append = (heard: ConversationTurn): void => {
    const turn = heard.role === "assistant" ? written(heard) : heard;
    if (turn.mode) mode.value = turn.mode;
    if (turn.kind === "drop") {
      turns = turns.filter((row) => !row.queued || (!!turn.text && row.text !== turn.text));
      return;
    }
    if (turn.kind === "done") {
      if (turn.ref) {
        if (turn.failed) withdraw(turn.ref);
        age.close(turn.ref);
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
        settle(turn);
        wrote.value = false;
      }
      if (turn.joined) closing.hear(turn);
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
    closing.hear(turn);
    if (turn.kind === "message") {
      block(turn);
      turns.push(turn);
      show(turn);
      return;
    }
    if (turn.kind === "acting") {
      age.open(turn);
      block(turn);
      if (wroteIn(turn)) wrote.value = true;
      show(turn);
      return;
    }
    if (turn.kind === "narration" || turn.kind === "thinking") {
      block(turn);
      show(turn);
      return;
    }
    closing.take();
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
    closing.take();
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
    isAwaiting: awaiting,
    mascot,
    mode,
    model,
    prepend,
    receive,
    reset,
    results,
    settle,
    stream,
    turns: () => turns,
    write,
    writing,
  };
};
