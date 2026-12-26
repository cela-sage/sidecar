import type { Agent } from "@cela/design";
import { refThrottled } from "@vueuse/core";
import type { ComputedRef, Ref } from "vue";
import type { PromptSent } from "~/stores/composer/delivery";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import type { SaidElsewhere } from "~/utils/conversation/at";
import type { FoldedBlocks } from "~/utils/conversation/fold";
import { MASCOT_STATE } from "~/utils/conversation/turn/phase";
import { QuoteReactions } from "~~/shared/utils/quote";
import type { SpotReactions } from "./spots.ts";
import type { Conversation } from "./view.ts";

export interface TalkOptions {
  /** Empty while there is nobody to hear. */
  key: ComputedRef<string>;
  /** Draws only what was said from this moment on. */
  since?: () => number;
  /** What was said in another place and belongs in this chat. */
  elsewhere?: () => SaidElsewhere | undefined;
}

/** What is said in one place, as the chat there draws it: with an agent, on a ticket or beside a file. */
export interface Talk {
  agent: ComputedRef<Agent | undefined>;
  blocks: ComputedRef<ConversationBlock[]>;
  /** Its live line opens on what was done so far. */
  canOpen: ComputedRef<boolean>;
  /** The conversation whose files its words name, where it has one. */
  conversation: ComputedRef<string>;
  /** What the running turn has done so far, which its live line opens. */
  doing: ComputedRef<FoldedBlocks["doing"]>;
  /** Somebody hears a reaction to what was said here, and a reply. */
  hears: boolean;
  isBusy: ComputedRef<boolean>;
  /** The turn is over and what it took is not known yet. */
  isCounting: ComputedRef<boolean>;
  /** What was said before is all here, so what comes from now on is new. */
  isRead: ComputedRef<boolean>;
  /** The live line says how far the work is, with nobody at it right now. */
  isResting: ComputedRef<boolean>;
  isTyping: ComputedRef<boolean>;
  key: ComputedRef<string>;
  /** What the agent is doing, in words. */
  line: Readonly<Ref<string>>;
  pending: ComputedRef<PromptSent[]>;
  /** Given where they are not kept with a conversation. */
  reactions?: SpotReactions;
  results: Readonly<Ref<Map<string, ConversationTurn>>>;
  tip: ComputedRef<string>;
}

/** A chat with an agent, read off its conversation. */
export interface AgentTalk extends Talk {
  live: Conversation;
}

/** A chat from what was said in it and whatever else it has. */
export const talkOf = (given: Partial<Talk> & Pick<Talk, "blocks" | "key">): Talk => ({
  agent: computed(() => undefined),
  canOpen: computed(() => !!given.doing?.value.turns.length),
  conversation: computed(() => ""),
  doing: computed(() => ({ turns: [] })),
  hears: false,
  isBusy: computed(() => false),
  isCounting: computed(() => false),
  isRead: computed(() => true),
  isResting: computed(() => false),
  isTyping: computed(() => false),
  line: ref(""),
  pending: computed(() => []),
  results: computed(() => new Map()),
  tip: computed(() => ""),
  ...given,
});

// The transcript can stamp a message a moment before the page did.
const EARLY_MS = 5000;
// A run of quick calls changes the line faster than anyone reads it.
const LINE_MS = 900;

// A message queued behind a running turn is there only once delivered, so the sent copy stands in until then.
/** Whether what was sent already stands among these turns, on its own or with the reactions the server puts ahead of it. */
export const hasLanded = ({ at, text }: PromptSent, turns: ConversationTurn[]): boolean => {
  const words = QuoteReactions.without(text).trim();
  return turns.some(
    (said) =>
      (said.role === "user" || said.kind === "command") &&
      said.at >= at - EARLY_MS &&
      QuoteReactions.without(said.text).trim() === words,
  );
};

export const useTalk = ({ elsewhere = () => undefined, key, since = () => 0 }: TalkOptions): AgentTalk => {
  const sidecar = $sidecar();
  const { busy, presence, turn } = $conversation();
  const saved = $saved();
  const helpers = $helper();
  const { delivery } = $composer();
  const questions = $questions();
  const shell = $shell();
  const talker = useTalker(() => key.value);
  const live = useConversation(() => key.value || undefined);

  const isFront = computed(() => key.value === sidecar.sessionKey);
  // A plain function, because the reader pushes into one array, and a computed that returns the same array wakes nobody.
  const heard = (): ConversationTurn[] => {
    const from = since();
    const all = [...live.stream.value, ...live.writing.value.filter(({ kind }) => kind === "narration")];
    return from ? all.filter(({ at }) => at >= from) : all;
  };
  const isBusy = computed(
    () => live.isBehind.value || (!isOffline(sidecar.sessions, key.value) && !!busy.keys[key.value]?.doing),
  );
  const isCompacting = computed(() => isBusy.value && !!busy.keys[key.value]?.compacting);
  const isReading = computed(() => !isBusy.value && delivery.isReading(key.value));
  const isWaking = computed(() => delivery.wakingKey === key.value || (isFront.value && presence.isResuming));

  const agent = computed((): Agent | undefined => {
    const isThinking = isWaking.value || isCompacting.value || isReading.value;
    const { face } = talker.value;
    return face && { ...face, state: isThinking ? "thinking" : MASCOT_STATE[live.mascot.value] };
  });

  // What a Project Lead or Chief of Staff says first reads as its own, so what Sidecar told it stays out of its chat.
  const isUntold = (aside: Aside): boolean => {
    const { role } = talker.value;
    return (role === "EA" || role === "PL") && saved.chat.detail !== "verbose" && Asides.isBySidecar(aside);
  };

  const folded = computed(() => {
    const from = since();
    const stream = heard();
    const shownTo = live.isBehind.value ? (stream.at(-1)?.at ?? 0) : Infinity;
    const said = {
      key: key.value,
      stream,
      open: live.isBehind.value ? {} : questions.open,
      runs: isFront.value ? shell.of(key.value).filter((one) => one.startedAt >= from) : [],
      worked: isFront.value ? turn.shownWorked.filter((one) => one.at >= from && one.until <= shownTo) : [],
      hasOlder: live.hasOlder.value,
    };
    const all = ConversationBlocks.of({ ...said, detail: "default" });
    const { blocks, doing } = ConversationBlocks.fold({ blocks: all, isLive: isBusy.value });
    const started = helpers.startedBy(key.value);
    const joined = (list: ConversationBlock[]): ConversationBlock[] => {
      const told = list.filter((block) => block.kind !== "aside" || !isUntold(block.aside));
      return ConversationBlocks.withHelpers({ blocks: ConversationBlocks.join(told), helpers: started, since: from });
    };
    if (saved.chat.detail === "default") return { blocks: joined(blocks), doing, work: doing.turns };
    const shown = ConversationBlocks.of({ ...said, detail: saved.chat.detail });
    return { blocks: joined(shown), doing: { turns: [] }, work: doing.turns };
  });
  const blocks = computed(() => {
    const more = elsewhere();
    return more && more.at >= since()
      ? ConversationBlocks.withElsewhere(folded.value.blocks, more)
      : folded.value.blocks;
  });
  const doing = computed(() => folded.value.doing);
  const work = computed(() => folded.value.work);

  // A message tells what came before it, so past one only a call without its result still runs.
  const isUnderWay = ({ at, kind, ref }: ConversationTurn): boolean => {
    const told = live.stream.value.findLast((one) => one.kind === "message")?.at ?? 0;
    return at > told || (kind === "acting" && !!ref && !live.results.value.has(ref));
  };

  const saying = computed(() => {
    if (isWaking.value) return "Waking up";
    if (live.isBehind.value) return Activity.WRITING;
    if (isReading.value) return "Reading your message";
    if (isCompacting.value) return "Making room to remember";
    if (live.isAwaiting.value) {
      const asked = live.stream.value.findLast(({ role }) => role === "user");
      if (asked?.via === "channel") return isUntold(Asides.of(asked.text)) ? "Thinking" : "Reading a note";
      return asked && QuoteReactions.isAlone(asked.text) ? "Reading your reaction" : "Reading your message";
    }
    const calling = live.writing.value.filter(({ kind }) => kind === "acting");
    const turns = [...work.value, ...calling].filter(isUnderWay);
    return Activity.lineOf(turns) ?? "Thinking";
  });

  const line = refThrottled(saying, LINE_MS, true);

  const startedAt = computed(
    () =>
      (isFront.value ? turn.live?.startedAt : undefined) ??
      live.stream.value.findLast((one) => one.role === "user" && !one.queued && !one.joined)?.at,
  );
  const tip = computed(() => {
    if (!isFront.value) return "";
    const isTimed = !!startedAt.value && !isCompacting.value && isBusy.value;
    const time = isTimed ? When.elapsed(turn.now - (startedAt.value ?? 0)) : "";
    return [time, turn.live && TurnFigures.liveTip(turn.live)].filter(Boolean).join(" · ");
  });

  const isCounting = computed(() => isFront.value && !isBusy.value && turn.isCounting);

  const isAsking = computed(() => blocks.value.some((block) => block.kind === "asking"));
  const isTyping = computed(
    () => isWaking.value || ((isBusy.value ? live.isReplayed.value : isReading.value) && !isAsking.value),
  );

  const pending = computed(() =>
    delivery.sent.filter((one) => one.key === key.value && !hasLanded(one, live.stream.value)),
  );
  const isRead = computed(() => live.isReplayed.value);

  watch([() => live.stream.value.length, () => delivery.sent.length], () => {
    for (const one of delivery.sent) if (one.key === key.value && hasLanded(one, live.stream.value)) delivery.drop(one);
  });

  const talk = talkOf({
    agent,
    blocks,
    conversation: key,
    doing,
    hears: true,
    isBusy,
    isCounting,
    isRead,
    isTyping,
    key,
    line,
    pending,
    results: live.results,
    tip,
  });
  return { ...talk, live };
};
