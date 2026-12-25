import { useTimeoutFn } from "@vueuse/core";
import { uniq } from "es-toolkit";
import type { InjectionKey } from "vue";
import type { ReactionItem } from "@cela/design";
import { ChatSpot } from "~~/shared/utils/conversation";
import { Emoji } from "~~/shared/utils/emoji";
import { Plain } from "~~/shared/utils/plain";
import { QuoteNotes, QuoteReactions } from "~~/shared/utils/quote";
import type { Talk } from "./talk.ts";

/** One bubble of a chat, as a reaction or a reply names it. */
export interface ChatBubble {
  message: string;
  source: string;
  spot: string;
  text: string;
}

export interface ChatSpots {
  failureOf: (spot: string) => string | undefined;
  isMarked: (spot: string) => boolean;
  jump: (spot: string) => void;
  react: (bubble: ChatBubble, emoji: string) => void;
  reactionsOf: (spot: string) => ReactionItem[];
  reply: (bubble: ChatBubble) => void;
  /** The bubble a quote was taken from, while the chat still holds it. */
  spotOf: (quote: string) => string | undefined;
}

const KEY: InjectionKey<ChatSpots> = Symbol("chat-spots");
const QUOTE_MAX = 200;
const MARK_MS = 1600;
// Long enough to take a slip back before its agent reads it.
const ANSWERS_AFTER_MS = 1200;
const ASKS = /\?[\s"'”’)*_]*$/;

// A message is known by how it opens, and one that answers another by its own words.
const quoteOf = (text: string): string => {
  const words = QuoteNotes.parse(text).notes.length ? QuoteReactions.lineOf(text) : text;
  const [opening = ""] = words.trim().split(/\n{2,}/);
  return shorten(Plain.of(opening), QUOTE_MAX);
};

const bubblesOf = (block: ConversationBlock): { spot: string; text: string }[] => {
  if (block.kind === "you") return [{ spot: ChatSpot.of(block.turn), text: block.text }];
  if (block.kind !== "said") return [];
  return Bubbles.ofTurn(block.turn).map(({ text }, at) => ({ spot: ChatSpot.of(block.turn, at), text }));
};

/** Gives every bubble of a chat its reactions, a reply and the way back from a quote. */
export const provideChatSpots = (talk: Talk): void => {
  const prompt = $prompt();
  const draft = $draft();
  const reaction = $reaction();
  const talker = useTalker(() => talk.key.value);
  const marked = ref<string>();
  const settle = useTimeoutFn(() => (marked.value = undefined), MARK_MS, { immediate: false });

  watch(talk.key, (key) => key && !$chief().isUnsaid(key) && reaction.load(key), { immediate: true });

  // The line that says how long a turn took stands under its last words and says nothing itself.
  const isWaiting = (spot: string): boolean => {
    const last = talk.blocks.value.findLast(({ kind }) => kind !== "worked");
    const newest = last?.kind === "said" ? bubblesOf(last).at(-1) : undefined;
    return !talk.isBusy.value && newest?.spot === spot && ASKS.test(newest.text);
  };

  const react = async ({ source, spot, text }: ChatBubble, emoji: string): Promise<void> => {
    const key = talk.key.value;
    const remove = reaction.ownOf(key, spot).some((one) => one.emoji === emoji);
    const isAnswer = !remove && isWaiting(spot);
    const isKept = await reaction.react({
      about: { quote: quoteOf(text), source },
      emoji,
      key,
      spot,
      ...filled({ remove }),
    });
    if (!isKept || !isAnswer) return;
    setTimeout(() => {
      if (reaction.ownOf(key, spot).some((one) => !one.isHeard)) prompt.nod(key);
    }, ANSWERS_AFTER_MS);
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

  const jump = (spot: string): void => {
    document
      .querySelector(`[data-spot="${CSS.escape(spot)}"]`)
      ?.scrollIntoView({ block: "center", behavior: Motion.isReduced() ? "auto" : "smooth" });
    marked.value = spot;
    settle.start();
  };

  provide(KEY, {
    failureOf: (spot) => reaction.failures[spot],
    isMarked: (spot) => marked.value === spot,
    jump,
    react: (bubble, emoji) => void react(bubble, emoji),
    reactionsOf,
    reply: ({ message, source, text }) => draft.reply({ key: talk.key.value, message, quote: quoteOf(text), source }),
    spotOf: (quote) => {
      const all = talk.blocks.value.flatMap(bubblesOf);
      const passage = Plain.of(quote);
      const whole = all.findLast(({ text }) => quoteOf(text) === quote);
      return (whole ?? all.findLast(({ text }) => Plain.of(text).includes(passage)))?.spot;
    },
  });
};

/** Nothing outside a chat, where a bubble is only drawn. */
export const useChatSpots = (): ChatSpots | undefined => inject(KEY, undefined);
