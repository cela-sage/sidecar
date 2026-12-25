import { until, useEventListener } from "@vueuse/core";
import type { LoginMethod } from "~~/shared/types/account";
import type { AskReply } from "~~/shared/types/asks";
import type { QuestionOption } from "~~/shared/types/question";
import type { MentionCard, PermissionCard, QuestionCard, StackCard } from "~/utils/notice/cards";

export interface Press {
  label: string;
  reason?: string;
  run: () => void;
}

type CardOf<K extends StackCard["kind"]> = Extract<StackCard, { kind: K }>;

interface Answered {
  card: StackCard;
  reply: AskReply;
  said: string;
}

interface Now {
  card: StackCard;
  label: string;
  line: string;
  run: () => Promise<void>;
}

export interface Told {
  card: StackCard;
  /** What the user said to it, in one line. */
  line: string;
  /** Sends the answer, which waits a moment so that Undo takes it back before anyone reads it. */
  send?: () => Promise<void>;
  /** Somebody answered first, so the line says that and takes no tick. */
  isLate?: boolean;
}

const UNDO_MS = 4000;
const LOADING_MS = 1000;
const LEAVING_MS = 3000;
const METHODS: { label: string; method: LoginMethod }[] = [
  { label: "Claude account", method: "claudeai" },
  { label: "Console", method: "console" },
];

const raisedOf = ({ name, raise: { options, text } }: MentionCard): RaiseAnswer[] =>
  ChannelRaise.answers({ name, options, text });
const TAKES_WORDS: StackCard["kind"][] = ["escalation", "mention", "question", "signOff"];

/** What needs the user, asked one at a time: whatever comes in waits, so the question under the pointer stays the one that was read. */
export const $round = defineStore(() => {
  const chief = $chief();
  const front = $frontProject();
  const needs = $needs();
  const questions = $questions();

  const at = ref(Date.now());
  const held = ref<string>();
  const gone = ref<string[]>([]);
  const answered = ref(0);
  const told = shallowRef<Told>();
  const pressed = shallowRef<Told>();
  const drafts = ref<Partial<Record<string, string>>>({});
  const isWritingBack = ref(false);
  let undoing: ReturnType<typeof setTimeout> | undefined;

  const open = computed(() => needs.here.cards.filter(({ id }) => !gone.value.includes(id)));
  const current = computed(() => open.value.find(({ id }) => id === held.value) ?? open.value[0]);
  const rest = computed(() => {
    const place = open.value.findIndex(({ id }) => id === current.value?.id);
    return [...open.value.slice(place + 1), ...open.value.slice(0, Math.max(place, 0))];
  });
  const left = computed(() => open.value.length);
  const newest = computed(() => Math.max(...open.value.map(({ at: since }) => Date.parse(since) || 0)));
  const total = computed(() => answered.value + left.value);
  const isShown = computed(() => total.value > 0 || needs.here.finished.length > 0);

  const ask = (id?: string): void => {
    held.value = id;
    at.value = Date.now();
    isWritingBack.value = false;
  };

  const flush = async (): Promise<void> => {
    clearTimeout(undoing);
    if (!told.value?.send) return;
    const { card, line, send } = told.value;
    told.value = { card, line };
    await send();
    const isRefused = !!needs.failures[card.id];
    const isListed = (): boolean => needs.here.cards.some(({ id }) => id === card.id);
    if (!isRefused) await until(isListed).toBe(false, { timeout: LEAVING_MS });
    gone.value = gone.value.filter((id) => id !== card.id);
    if (!isRefused) return;
    const isLate = !isListed();
    const late = { card, isLate, line: `${card.name} already had an answer, so yours wasn't sent` };
    if (told.value?.card.id === card.id) told.value = isLate ? late : undefined;
    if (isLate) return;
    answered.value = Math.max(answered.value - 1, 0);
    ask(card.id);
  };

  const tell = (next: Told & Required<Pick<Told, "send">>): void => {
    void flush();
    const following = rest.value[0]?.id;
    gone.value = [...gone.value, next.card.id];
    answered.value += 1;
    told.value = next;
    ask(following);
    undoing = setTimeout(() => void flush(), UNDO_MS);
  };

  const undo = (): void => {
    clearTimeout(undoing);
    const { card } = told.value ?? {};
    if (!card) return;
    told.value = undefined;
    gone.value = gone.value.filter((id) => id !== card.id);
    answered.value = Math.max(answered.value - 1, 0);
    ask(card.id);
  };

  const skip = (): void => ask(rest.value[0]?.id);

  const answer = ({ card, reply, said }: Answered): void =>
    tell({ card, line: `You told ${card.name}: ${said}`, send: () => needs.reply(card, reply) });

  // An agent stands still until these land, and one may ask for a fingerprint, so they go at once.
  const pick = (card: QuestionCard | PermissionCard, said: string): void => {
    pressed.value = { card, line: `You told ${card.name}: ${said}` };
    void questions.pick({ ref: card.ref, question: card.question.question, answer: said });
  };

  const say = (card: StackCard, text: string): void => {
    isWritingBack.value = false;
    if (card.kind === "question") return pick(card, text);
    if (card.kind !== "signOff") return answer({ card, reply: { text }, said: text });
    tell({ card, line: `You told ${card.name}: ${text}`, send: () => needs.sendBack(card, text) });
  };

  const optionsOf = (card: StackCard): QuestionOption[] => {
    if (card.kind === "question" || card.kind === "permission") return card.question.options;
    if (card.kind === "escalation") return card.options.map((label) => ({ label }));
    if (card.kind !== "mention") return [];
    return raisedOf(card);
  };

  const now = ({ card, label, line, run }: Now): Press => ({
    label,
    run: () => {
      pressed.value = { card, line };
      void run();
    },
  });
  const look = (card: StackCard, label: string): Press => ({ label, run: () => needs.open(card) });
  const picks = (card: QuestionCard | PermissionCard): Press[] =>
    card.question.options.map(({ label }) => ({ label, run: () => pick(card, label) }));

  const presses: { [K in StackCard["kind"]]: (card: CardOf<K>) => Press[] } = {
    blocked: (card) => [
      now({ card, label: "Run it", line: `You let ${card.name} run it`, run: () => needs.approve(card) }),
    ],
    dismiss: (card) =>
      card.options.map((label) =>
        now({ card, label, line: `You told ${card.name}: ${label}`, run: () => needs.dismiss(card, label) }),
      ),
    escalation: (card) =>
      card.options.map((label) => ({ label, run: () => answer({ card, reply: { pick: label }, said: label }) })),
    login: (card) =>
      METHODS.map(({ label, method }) =>
        now({ card, label, line: "You signed in again", run: () => needs.signIn(method, card.ask) }),
      ),
    mention: (card) =>
      raisedOf(card).map(({ label, reason, reply }) => ({
        label,
        reason,
        run: () => answer({ card, reply, said: label }),
      })),
    permission: picks,
    question: picks,
    signOff: (card) => [
      {
        label: "Sign it off",
        run: () => tell({ card, line: `You signed off ${card.text}`, send: () => needs.signOff(card) }),
      },
      look(card, "Take a look"),
    ],
    stopped: (card) =>
      card.pressable.length
        ? [
            now({
              card,
              label: card.act,
              line: `You told ${card.name} to go on`,
              run: () => needs.continueAll(card),
            }),
          ]
        : [],
    waits: (card) => [look(card, "Read it")],
  };

  const pressesOf = <K extends StackCard["kind"]>(card: CardOf<K> & { kind: K }): Press[] => presses[card.kind](card);

  const canSay = ({ kind }: StackCard): boolean => TAKES_WORDS.includes(kind);

  /** Lets the prompt answer whoever asked, until the words are sent. */
  const writeBack = (): void => {
    isWritingBack.value = true;
    at.value = Date.now();
  };

  // Asks load from several places, so what comes first stands once all of them had their moment to come before it.
  const lead = (first?: string): void => {
    if (first && !answered.value && Date.now() - at.value < LOADING_MS) ask(first);
  };

  const begin = (): void => {
    void flush();
    told.value = undefined;
    answered.value = 0;
    ask(open.value[0]?.id);
  };

  watch(
    current,
    (now, was) => {
      if (now?.id === was?.id) return;
      if (was && pressed.value?.card.id === was.id && !gone.value.includes(was.id)) {
        void flush();
        told.value = pressed.value;
        answered.value += 1;
      }
      if (!was) {
        void flush();
        told.value = undefined;
        answered.value = 0;
      }
      if (now?.id !== held.value) ask(now?.id);
    },
    { immediate: true },
  );
  watch(() => open.value[0]?.id, lead);
  watch([() => front.project?.key, () => chief.newsAsked], begin);
  useEventListener(window, "pagehide", () => void flush());

  return {
    at,
    canSay,
    current,
    drafts,
    isShown,
    isWritingBack,
    left,
    newest,
    optionsOf,
    pick,
    pressesOf,
    rest,
    say,
    skip,
    told,
    total,
    undo,
    writeBack,
  };
});
