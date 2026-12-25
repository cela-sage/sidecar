import { until, useEventListener } from "@vueuse/core";
import { omit, uniq } from "es-toolkit";
import type { LoginMethod } from "~~/shared/types/account";
import type { AskReply } from "~~/shared/types/asks";
import type { QuestionOption } from "~~/shared/types/question";
import type { MentionCard, PermissionCard, QuestionCard, StackCard } from "~/utils/notice/card/kind";
import { $needs } from "./needs.ts";

export interface Press {
  label: string;
  reason?: string;
  run: () => void;
}

type CardOf<K extends StackCard["kind"]> = Extract<StackCard, { kind: K }>;

interface Said {
  card: StackCard;
  /** What the user said to it, in one line. */
  line: string;
}

interface Held extends Said {
  phase: "held";
  /** Sends the answer, which waits a moment so that Undo takes it back before anyone reads it. */
  send: () => Promise<void>;
}

/** An answer from its press until its row leaves. A late one came after somebody else's. */
export type Told = Held | (Said & { phase: "late" | "sent" });

export interface WaitingRow {
  card: StackCard;
  told?: Told;
}

interface Answered {
  card: StackCard;
  reply: AskReply;
  said: string;
}

interface Now extends Said {
  label: string;
  run: () => Promise<void>;
}

const UNDO_MS = 4000;
const LEAVING_MS = 3000;
const LINGERS_MS = 2500;
const BACK = "Claude Code is back";
const METHODS: { label: string; method: LoginMethod }[] = [
  { label: "Claude account", method: "claudeai" },
  { label: "Console", method: "console" },
];

const raisedOf = ({ name, raise: { options, text } }: MentionCard): RaiseAnswer[] =>
  ChannelRaise.answers({ name, options, text });
const TAKES_WORDS: StackCard["kind"][] = ["escalation", "mention", "question", "signOff"];

/** What waits on the user, as the list over Chief of Staff's chat shows it: each ask is read and answered on its own. */
export const $waiting = defineStore(() => {
  const front = $frontProject();
  const needs = $needs();
  const questions = $questions();

  const order = ref<string[]>([]);
  const told = shallowRef<Partial<Record<string, Told>>>({});
  const opened = ref<string>();
  const isPointed = ref(false);
  const writingTo = ref<string>();
  const drafts = ref<Partial<Record<string, string>>>({});
  const pressed = new Map<string, Said>();
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

  const listed = computed(() => new Map(needs.here.cards.map((card) => [card.id, card])));
  const cardOf = (id: string): StackCard | undefined => told.value[id]?.card ?? listed.value.get(id);
  const rows = computed(() =>
    order.value.flatMap((id): WaitingRow[] => {
      const card = cardOf(id);
      return card ? [{ card, told: told.value[id] }] : [];
    }),
  );
  const open = computed(() => needs.here.cards.filter(({ id }) => !told.value[id]));
  const left = computed(() => open.value.length);
  const newest = computed(() => Math.max(...open.value.map(({ at }) => Date.parse(at) || 0)));
  const asked = computed(() => open.value.find(({ id }) => id === writingTo.value));

  const put = (id: string, next?: Told): void => {
    clearTimeout(timers.get(id));
    timers.delete(id);
    told.value = next ? { ...told.value, [id]: next } : omit(told.value, [id]);
  };

  const undo = (id: string): void => put(id);

  /** Says it in the row for a moment, and then the row leaves. */
  const linger = (next: Told): void => {
    const { id } = next.card;
    put(id, next);
    timers.set(
      id,
      setTimeout(() => put(id), LINGERS_MS),
    );
  };

  // Sending can take as long as the agent takes to wake, so the row leaves with its ask and not with the call.
  const settle = async (id: string): Promise<void> => {
    const held = told.value[id];
    if (held?.phase !== "held") return;
    const { card, line, send } = held;
    put(id, { card, line, phase: "sent" });
    const sending = send();
    const isListed = (): boolean => listed.value.has(id);
    if (isListed()) {
      await Promise.race([sending, until(isListed).toBe(false)]);
      if (!isListed()) put(id);
    }
    await sending;
    if (!needs.failures[id]) await until(isListed).toBe(false, { timeout: LEAVING_MS });
    else if (!isListed())
      return linger({ card, line: `${card.name} already had an answer, so yours wasn't sent`, phase: "late" });
    put(id);
  };

  const close = (): void => {
    opened.value = undefined;
    writingTo.value = undefined;
  };

  const turn = (id: string): void => {
    const isOpen = opened.value === id;
    close();
    if (!isOpen) opened.value = id;
  };

  const tell = ({ card, line, send }: Omit<Held, "phase">): void => {
    if (opened.value === card.id) close();
    put(card.id, { card, line, phase: "held", send });
    timers.set(
      card.id,
      setTimeout(() => void settle(card.id), UNDO_MS),
    );
  };

  const answer = ({ card, reply, said }: Answered): void =>
    tell({ card, line: `You told ${card.name}: ${said}`, send: () => needs.reply(card, reply) });

  // An agent stands still until these land, and one may ask for a fingerprint, so they go at once.
  const pick = (card: QuestionCard | PermissionCard, said: string): void => {
    pressed.set(card.id, { card, line: `You told ${card.name}: ${said}` });
    void questions.pick({ ref: card.ref, question: card.question.question, answer: said });
  };

  const say = (card: StackCard, text: string): void => {
    writingTo.value = undefined;
    if (card.kind === "question") return pick(card, text);
    if (card.kind === "setup") return void press({ card, line: BACK, run: () => needs.reply(card, { text }) });
    if (card.kind !== "signOff") return answer({ card, reply: { text }, said: text });
    tell({ card, line: `You told ${card.name}: ${text}`, send: () => needs.sendBack(card, text) });
  };

  const optionsOf = (card: StackCard): QuestionOption[] => {
    if (card.kind === "question" || card.kind === "permission") return card.question.options;
    if (card.kind === "escalation") return card.options.map((label) => ({ label }));
    if (card.kind !== "mention") return [];
    return raisedOf(card);
  };

  const press = async ({ card, line, run }: Omit<Now, "label">): Promise<void> => {
    pressed.set(card.id, { card, line });
    await run();
    if (needs.failures[card.id]) pressed.delete(card.id);
  };
  const now = ({ label, ...pressing }: Now): Press => ({ label, run: () => void press(pressing) });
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
    setup: (card) => [
      now({ card, label: "Install it", line: BACK, run: () => needs.reply(card, { pick: "install" }) }),
      { label: "I already have it", run: () => writeBack(card.id) },
    ],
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
  const writeBack = (id: string): void => {
    opened.value = id;
    writingTo.value = id;
  };

  const isStill = computed(() => isPointed.value || !!opened.value);
  // What stops an agent comes first. While the pointer is on the list or one is being read no row moves, so it goes last until then.
  const arrange = (): void => {
    const ids = uniq([...order.value, ...listed.value.keys(), ...Object.keys(told.value)]);
    const cards = ids.flatMap((id) => cardOf(id) ?? []);
    order.value = (isStill.value ? cards : cards.sort(AskCards.inOrder)).map(({ id }) => id);
  };

  const settleAll = (): void => {
    for (const id of Object.keys(told.value)) void settle(id);
  };

  const begin = (): void => {
    settleAll();
    pressed.clear();
    told.value = {};
    close();
    arrange();
  };

  watch(() => front.project?.key, begin);
  watch(
    listed,
    (now, was) => {
      for (const id of was?.keys() ?? []) {
        const said = pressed.get(id);
        if (now.has(id) || !said) continue;
        pressed.delete(id);
        linger({ ...said, phase: "sent" });
      }
      arrange();
    },
    { immediate: true },
  );
  watch([isStill, told], arrange);
  useEventListener(window, "pagehide", settleAll);

  return {
    asked,
    canSay,
    close,
    drafts,
    isPointed,
    left,
    newest,
    opened,
    optionsOf,
    pick,
    pressesOf,
    rows,
    say,
    turn,
    undo,
    writeBack,
    writingTo,
  };
});
