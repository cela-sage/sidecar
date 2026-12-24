import type { Agent } from "@cela/design";
import type { ComputedRef } from "vue";
import type { PromptSent } from "~/stores/composer/prompt";
import type { ConversationTurn } from "~/utils/conversation/turn/parse";
import { MASCOT_STATE } from "~/utils/conversation/turn/phase";
import { Plain } from "~~/shared/utils/plain";
import type { Conversation } from "./view.ts";

export interface TalkOptions {
  key: ComputedRef<string>;
  /** Draws only what was said from this moment on. */
  since?: () => number;
}

export interface Talk {
  agent: ComputedRef<Agent | undefined>;
  blocks: ComputedRef<ConversationBlock[]>;
  /** The steps of the turn that is running, which its live line opens. */
  doing: ComputedRef<ConversationTurn[]>;
  isBusy: ComputedRef<boolean>;
  isTyping: ComputedRef<boolean>;
  key: ComputedRef<string>;
  line: ComputedRef<string>;
  /** The line is a thought as it comes, words to read and not a state. */
  isThought: ComputedRef<boolean>;
  live: Conversation;
  pending: ComputedRef<PromptSent[]>;
  tip: ComputedRef<string>;
}

// The transcript can stamp a message a moment before the page did.
const EARLY_MS = 5000;

export const useTalk = ({ key, since = () => 0 }: TalkOptions): Talk => {
  const sc = useSidecar();
  const busy = $busy();
  const chief = $chief();
  const detail = useChatDetail();
  const presence = $presence();
  const prompt = $prompt();
  const questions = $questions();
  const shell = $shell();
  const turn = $turn();
  const talker = useTalker(() => key.value);
  const live = useConversation(() => (chief.isUnsaid(key.value) ? undefined : key.value));

  const isFront = computed(() => key.value === sc.sessionKey.value);
  // A plain function, because the reader pushes into one array, and a computed that returns the same array wakes nobody.
  const heard = (): ConversationTurn[] => {
    const from = since();
    const all = [...live.stream.value, ...live.writing.value.filter(({ kind }) => kind === "narration")];
    return from ? all.filter(({ at }) => at >= from) : all;
  };
  const isBusy = computed(() => !isOffline(sc.sessions.value, key.value) && !!busy.keys[key.value]?.doing);
  const isCompacting = computed(() => isBusy.value && !!busy.keys[key.value]?.compacting);
  const isReading = computed(() => !isBusy.value && prompt.isReading(key.value));
  const isWaking = computed(() => prompt.wakingKey === key.value || (isFront.value && presence.isResuming));

  const agent = computed((): Agent | undefined => {
    const isThinking = isWaking.value || isCompacting.value || isReading.value;
    const { face } = talker.value;
    return face && { ...face, state: isThinking ? "thinking" : MASCOT_STATE[live.mascot.value] };
  });

  const folded = computed(() => {
    const from = since();
    const all = ConversationBlocks.of({
      key: key.value,
      stream: heard(),
      detail: detail.detail.value,
      open: questions.open,
      runs: isFront.value ? shell.of(key.value).filter((one) => one.startedAt >= from) : [],
      inBlocks: shell.inBlocks,
      worked: isFront.value ? turn.shownWorked.filter((one) => one.at >= from) : [],
      hasOlder: live.hasOlder.value,
    });
    if (detail.detail.value !== "default") return { blocks: ConversationBlocks.join(all), doing: [] };
    const { blocks, doing } = ConversationBlocks.fold({ blocks: all, isLive: isBusy.value });
    return { blocks: ConversationBlocks.join(blocks), doing };
  });
  const blocks = computed(() => folded.value.blocks);
  const doing = computed(() => folded.value.doing);

  const thought = computed(() => {
    const now = live.writing.value.at(-1);
    return now?.kind === "thinking" ? thoughtOf(now.text) : "";
  });
  const line = computed(() => {
    if (isWaking.value) return "Waking up";
    if (isReading.value) return "Reading your message";
    if (isCompacting.value) return "Making room to remember";
    if (detail.detail.value === "verbose" && live.step.value) return live.step.value;
    if (blocks.value.some((block) => block.kind === "said" && block.turn.isWriting)) return "Writing";
    if (thought.value) return thought.value;
    const step = isFront.value ? turn.board.find((one) => one.status === "in_progress")?.doing : undefined;
    if (step) return step;
    const said = doing.value.findLast((one) => one.kind === "narration");
    const isPast = !!said && blocks.value.some((block) => block.kind === "said" && block.turn.at > said.at);
    return (said && !isPast && Plain.of(said.text).split("\n")[0]) || live.phase.value;
  });

  const isThought = computed(() => !!thought.value && line.value === thought.value);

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

  const isAsking = computed(() => blocks.value.some((block) => block.kind === "asking"));
  const isTyping = computed(
    () => isWaking.value || ((isBusy.value ? live.isReplayed.value : isReading.value) && !isAsking.value),
  );

  // A message queued behind a running turn reaches the stream only once delivered, so the sent copy stands in until then.
  const landedOf = (one: PromptSent): boolean =>
    live.stream.value.some(
      (said) =>
        (said.role === "user" || said.kind === "command") &&
        said.at >= one.at - EARLY_MS &&
        said.text.trim() === one.text.trim(),
    );
  const pending = computed(() => prompt.sent.filter((one) => one.key === key.value && !landedOf(one)));

  watch([() => live.stream.value.length, () => prompt.sent.length], () => {
    for (const one of prompt.sent) if (one.key === key.value && landedOf(one)) prompt.landed(one);
  });

  return { agent, blocks, doing, isBusy, isThought, isTyping, key, line, live, pending, tip };
};
