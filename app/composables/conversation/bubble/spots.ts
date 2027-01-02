import { useParentElement, useTimeoutFn } from "@vueuse/core";
import { uniq } from "es-toolkit";
import type { InjectionKey } from "vue";
import type { ReactionItem } from "@cela/design";
import { ChatSpot } from "~~/shared/utils/conversation";
import { Emoji } from "~~/shared/utils/emoji";
import { Plain } from "~~/shared/utils/plain";
import { QuoteNotes, QuoteReactions } from "~~/shared/utils/quote";
import type { Talk } from "../talk.ts";
import { useChatLanding, type ChatLanding } from "./landing.ts";

export interface ChatBubble {
  message: string;
  source: string;
  spot: string;
  text: string;
}

export interface SpotReactions {
  failureOf: (spot: string) => string | undefined;
  react: (bubble: ChatBubble, emoji: string) => void;
  reactionsOf: (spot: string) => ReactionItem[];
}

export interface ChatSpots extends SpotReactions {
  isMarked: (spot: string) => boolean;
  jump: (spot: string) => void;
  key: string;
  reply: (bubble: ChatBubble) => void;
  spotOf: (quote: string) => string | undefined;
}

const KEY: InjectionKey<ChatSpots> = Symbol("chat-spots");
const QUOTE_MAX = 200;
const MARK_MS = 1600;

const plainOf = (text: string): string => $names().named(Plain.of(text));

const quoteOf = (text: string): string => {
  const words = QuoteNotes.parse(text).notes.length ? QuoteReactions.lineOf(text) : text;
  const [opening = ""] = words.trim().split(/\n{2,}/);
  return shorten(plainOf(opening), QUOTE_MAX);
};

const bubbleOf = (block: ConversationBlock): { spot: string; text: string }[] => {
  if (block.kind === "you") return [{ spot: ChatSpot.of(block.turn), text: block.text }];
  return block.kind === "said" ? [{ spot: ChatSpot.of(block.turn), text: Bubbles.saidIn(block.turn) }] : [];
};

const useKeptReactions = (talk: Talk): SpotReactions => {
  const reaction = $reaction();
  const talker = useTalker(() => talk.key.value);

  watch(talk.key, (key) => key && !Unsaid.is(key) && reaction.load(key), { immediate: true });

  const react = ({ source, spot, text }: ChatBubble, emoji: string): void => {
    const key = talk.key.value;
    const remove = reaction.ownOf(key, spot).some((one) => one.emoji === emoji);
    void reaction.react({ about: { quote: quoteOf(text), source }, emoji, key, spot, ...filled({ remove }) });
  };

  const missedOf = (spot: string): string | undefined => {
    const missed = reaction.ownOf(talk.key.value, spot).findLast((one) => one.missed);
    return missed && `Your ${missed.emoji} did not reach ${talker.value.name}, because ${missed.missed}.`;
  };

  const reactionsOf = (spot: string): ReactionItem[] => {
    const all = reaction.of(talk.key.value, spot);
    return uniq(all.map(({ emoji }) => emoji)).map((emoji) => {
      const by = all.filter((one) => one.emoji === emoji).map((one) => one.by);
      const own = by.includes("you");
      const names = andList([...(by.includes("agent") ? [talker.value.name] : []), ...(own ? ["you"] : [])]);
      const code = Emoji.codeOf(emoji);
      return { emoji, ...filled({ code }), count: by.length, own, names: capital(names), gone: false };
    });
  };

  return { failureOf: (spot) => reaction.failures[spot] ?? missedOf(spot), react, reactionsOf };
};

export const provideChatSpots = (talk: Talk): void => {
  const { draft } = $composer();
  const home = useParentElement();
  const marked = ref<string>();
  const bubbles = computed(() => talk.blocks.value.flatMap(bubbleOf));
  const settle = useTimeoutFn(() => (marked.value = undefined), MARK_MS, { immediate: false });

  const hold = useHeld();
  const bubbleAt = (spot: string): Element | undefined =>
    home.value?.querySelector(`[data-spot="${CSS.escape(spot)}"]`) ?? undefined;

  const mark = (spot: string): void => {
    marked.value = spot;
    settle.start();
  };
  const jump = (spot: string): void => {
    bubbleAt(spot)?.scrollIntoView({ block: "center", behavior: Motion.isReduced() ? "auto" : "smooth" });
    mark(spot);
  };
  const land = ({ card, spot }: ChatLanding, onLanded: () => void): void => {
    const find = (): Element | undefined => {
      const bubble = bubbleAt(spot);
      return bubble?.querySelectorAll('[data-region="press-card"]')[card ?? -1] ?? bubble;
    };
    const onShown = (): void => {
      mark(spot);
      onLanded();
    };
    hold({ find, onShown });
  };

  useChatLanding({ land, talk });

  provide(KEY, {
    ...(talk.reactions ?? useKeptReactions(talk)),
    isMarked: (spot) => marked.value === spot,
    jump,
    get key() {
      return talk.key.value;
    },
    reply: ({ message, source, text }) => draft.reply({ key: talk.key.value, message, quote: quoteOf(text), source }),
    spotOf: (quote) => {
      const passage = plainOf(quote);
      const whole = bubbles.value.findLast(({ text }) => quoteOf(text) === quote);
      return (whole ?? bubbles.value.findLast(({ text }) => plainOf(text).includes(passage)))?.spot;
    },
  });
};

export const useChatSpots = (): ChatSpots | undefined => inject(KEY, undefined);
