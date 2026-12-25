import { useParentElement, useTimeoutFn } from "@vueuse/core";
import type { ComputedRef } from "vue";
import type { PromptSent } from "~/stores/composer/delivery";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import { QuoteReactions } from "~~/shared/utils/quote";
import type { Talk } from "./talk.ts";

const ARRIVING_MS = 1000;
// A message lands a moment before its turn runs, and the line stays through that.
const LINE_STAYS_MS = 160;
const LINE = "line";

export interface ArrivalsOptions {
  isAtEnd: () => boolean;
  talk: Talk;
}

interface Growth {
  began: number;
  /** How long its bubble had grown when it was drawn. */
  grown: number;
}

export interface Arrivals {
  /** How far along a bubble starts, where it takes over from one that was still growing. */
  grownOf: (turn: ConversationTurn) => string | undefined;
  /** The live line stands at the end of the chat. */
  hasLine: ComputedRef<boolean>;
  isArriving: (turn: ConversationTurn) => boolean;
  isLineArriving: ComputedRef<boolean>;
  /** What the chat opened with is on the page, so what comes and goes from here on moves. */
  isLive: Readonly<Ref<boolean>>;
  isSending: (one: PromptSent) => boolean;
}

const nameOf = ({ at, begunAt, isWriting, row, text }: ConversationTurn): string => {
  if (begunAt || isWriting) return `written:${begunAt ?? at}`;
  return row ?? `${at}:${text}`;
};
const sentNameOf = ({ at }: PromptSent): string => `sent:${at}`;
const isYours = ({ role }: ConversationTurn): boolean => role === "user";
const wordsOf = ({ text }: { text: string }): string => QuoteReactions.without(text).trim();

/** The bubbles of a chat, what stands between them and what it stands under, from top to bottom. */
const partsOf = (chat: Element): Element[] => [
  ...[...(chat.parentElement?.children ?? [])].filter((one) => one !== chat),
  ...[...chat.children].flatMap((child) => {
    const parts = [...child.querySelectorAll(".ink-bubble, [data-slides]")];
    return parts.length ? parts : [child];
  }),
];

// History lands in one snapshot and stays still, its reactions too, and words that grow or settle are the ones that already arrived.
// The words the user sent already stand in the chat, so the stored ones take their place, half grown where those were.
// A slide is measured right before the frame, because a bubble keeps the height of its raw words until they are parsed.
export const useArrivals = ({ isAtEnd, talk }: ArrivalsOptions): Arrivals => {
  const { blocks, isRead, isTyping, key, pending } = talk;
  const reaction = $reaction();
  const chat = useParentElement();
  const seen = new Set<string>();
  const arriving = shallowRef(new Map<string, Growth>());
  const isLive = ref(false);
  let isGliding = false;
  const settled = useTimeoutFn(() => (arriving.value = new Map()), ARRIVING_MS, { immediate: false });

  const turns = computed(() =>
    blocks.value.flatMap((block) => (block.kind === "said" || block.kind === "you" ? [block.turn] : [])),
  );
  const isTypingStill = ref(false);
  const { start: lapse, stop: hold } = useTimeoutFn(() => (isTypingStill.value = false), LINE_STAYS_MS, {
    immediate: false,
  });
  const hasLine = computed(() => isTyping.value || isTypingStill.value);

  const glide = (): void => {
    if (isGliding || !isLive.value || !chat.value) return;
    const slide = Motion.glide(partsOf(chat.value));
    isGliding = true;
    requestAnimationFrame(() => {
      isGliding = false;
      slide();
    });
  };

  watch(key, () => {
    seen.clear();
    isLive.value = false;
    isTypingStill.value = false;
    arriving.value = new Map();
  });

  watch(
    isTyping,
    (isOn) => {
      if (!isOn) return lapse();
      hold();
      isTypingStill.value = true;
    },
    { flush: "sync", immediate: true },
  );

  watch(
    [turns, pending, hasLine, isRead],
    ([said, sent, isLined, hasRead], [saidBefore = [], sentBefore = [], wasLined]) => {
      const freshSaid = said.filter((turn) => !seen.has(nameOf(turn)));
      const freshSent = sent.filter((one) => !seen.has(sentNameOf(one)));
      const names = new Set([...said.map(nameOf), ...sent.map(sentNameOf)]);
      for (const name of names) seen.add(name);

      const now = performance.now();
      const isMoving = isLive.value && isAtEnd();
      const replaced = [
        ...sentBefore.map((one) => ({ name: sentNameOf(one), words: wordsOf(one) })),
        ...saidBefore.filter(isYours).map((turn) => ({ name: nameOf(turn), words: wordsOf(turn) })),
      ].filter(({ name }) => !names.has(name));
      const growthOf = (turn: ConversationTurn): Growth | undefined => {
        const stood = isYours(turn) && replaced.find(({ words }) => words === wordsOf(turn));
        if (!stood) return isMoving ? { began: now, grown: 0 } : undefined;
        const { began } = arriving.value.get(stood.name) ?? {};
        return began ? { began, grown: now - began } : undefined;
      };

      const coming = new Map<string, Growth>();
      for (const turn of freshSaid) {
        const growth = growthOf(turn);
        if (growth) coming.set(nameOf(turn), growth);
      }
      for (const one of freshSent)
        if (Date.now() - one.at < ARRIVING_MS) coming.set(sentNameOf(one), { began: now, grown: 0 });
      if (isLive.value && isLined && !wasLined) coming.set(LINE, { began: now, grown: 0 });
      if (coming.size) {
        arriving.value = new Map([...arriving.value, ...coming]);
        settled.start();
      }
      if (freshSaid.length || freshSent.length || isLined !== wasLined) glide();
      isLive.value = hasRead;
    },
    { immediate: true },
  );

  watch(
    () => reaction.all(key.value),
    (_now, before) => before && glide(),
  );

  return {
    grownOf: (turn) => {
      const { grown } = arriving.value.get(nameOf(turn)) ?? {};
      return grown ? `${-Math.round(grown)}ms` : undefined;
    },
    hasLine,
    isArriving: (turn) => arriving.value.has(nameOf(turn)),
    isLineArriving: computed(() => arriving.value.has(LINE)),
    isLive: readonly(isLive),
    isSending: (one) => arriving.value.has(sentNameOf(one)),
  };
};
