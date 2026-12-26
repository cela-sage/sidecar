import { compact, uniq } from "es-toolkit";
import type { ComputedRef } from "vue";
import { agentOf } from "~/components/channel/face.vue";
import { hasLanded, talkOf, type Talk } from "~/composables/conversation";
import type { Speaker } from "~/utils/channel/cast";
import type { EscalationCard } from "~/utils/notice/card/kind";
import { TicketThread, type TicketLine } from "~/utils/ticket/thread";
import type { TaskMeta } from "~/utils/workstream/look";
import type { TicketComment } from "~~/shared/types/ticket";
import { useTicketSteps, type TicketStep } from "./steps.ts";

export interface TicketTalk {
  /** Answers what one of its messages asks, by a press. */
  pick: (block: string, label: string) => void;
  steps: ComputedRef<TicketStep[]>;
  talk: Talk;
}

export interface TicketTalkOptions {
  metaOf: () => TaskMeta;
  /** Whom the ticket is with. */
  ownerOf: () => Speaker;
}

type SaidBy = Pick<TicketComment, "from" | "key" | "who">;

/** What is said on the open ticket, as the chat it is. */
export const useTicketTalk = ({ metaOf, ownerOf }: TicketTalkOptions): TicketTalk => {
  const sidecar = $sidecar();
  const { needs } = $notice();
  const { delivery } = $composer();
  const { acts, talk } = $board();
  const { line, steps } = useTicketSteps(metaOf);
  const isLive = computed(() => talk.isWriting);
  const key = computed(() => TicketKey.keyOf(metaOf().slug));
  const cast = computed(() => ChannelCast.castOf({ members: [], removed: [] }, sidecar.sessions));

  // What moved a ticket keeps a name or only a role, and a role is whoever holds that seat over it.
  const knownAs = ({ from, key: by, who }: SaidBy): Speaker | undefined => {
    if (by) return cast.value.get(by);
    if (from) return [...cast.value.values()].find((one) => one.name === from || one.work === from);
    if (who === "YOU" || who === "UNSEATED") return undefined;
    return cast.value.get(
      TicketOwner.seated({ home: metaOf().task, role: who, sessions: sidecar.sessions })?.key ?? "",
    );
  };

  const speakerOf = (by: SaidBy): Speaker => {
    if (by.who === "YOU") return ChannelCast.you;
    const known = knownAs(by);
    if (known) return known;
    const name = by.from ?? (by.who === "UNSEATED" ? "An agent" : ROLE_NAME[by.who]);
    return { isMember: false, key: by.key ?? "", kind: "agent", name, presence: "removed", work: "" };
  };

  const thread = computed(() =>
    TicketThread.of({
      chat: talk.chat.turns,
      comments: talk.comments,
      entries: talk.entries,
      isWriting: talk.isWriting,
      key: key.value,
      owner: ownerOf(),
      placeOf: (slug) => Tasks.nameOf(sidecar.catalogue, slug).name,
      speakerOf,
    }),
  );
  const lines = computed(() => new Map(thread.value.lines.map((one) => [one.id, one])));
  const last = computed(() => TicketThread.lastOf(thread.value.lines));

  const isAsking = computed(
    () =>
      talk.isDrafting &&
      !talk.isWriting &&
      !!last.value?.options?.length &&
      thread.value.lines.at(-1)?.id === last.value.id,
  );
  const presses = computed(() => (acts.ask?.acts ?? []).map(({ label }) => label));

  const cardOf = ({ asks }: TicketLine): EscalationCard | undefined =>
    needs.here.cards.find((one): one is EscalationCard => one.kind === "escalation" && one.thread === asks);

  // A lead's word on a question goes under it, so what answers the question stands with the last of them.
  const isNewest = ({ asks, id }: TicketLine): boolean =>
    thread.value.lines.findLast((one) => one.asks === asks)?.id === id;

  // The first answer is the bright one, so what the lead would take comes first.
  const optionsOf = (said: TicketLine): string[] => {
    const options = (isNewest(said) && cardOf(said)?.options) || [];
    return uniq(compact([said.pick && options[said.pick - 1], ...options]));
  };

  // The newest words of a draft can offer answers of their own, which stand in for what the ticket can be answered with.
  const labelsOf = (said: TicketLine): string[] => {
    if (said.asks) return optionsOf(said);
    if (said.id !== last.value?.id) return [];
    return isAsking.value ? (said.options ?? []) : presses.value;
  };

  const failureOf = (said: TicketLine): string | undefined => {
    if (said.asks) return needs.failures[cardOf(said)?.id ?? ""];
    return said.id === last.value?.id ? acts.failure : undefined;
  };

  const answersOf = (labels: string[], failure?: string): SaidAnswers | undefined =>
    labels.length ? { options: labels.map((label) => ({ label })), ...filled({ failure }) } : undefined;

  // Where nobody has just spoken, whoever has the ticket asks what the presses answer.
  const closing = (): ConversationBlock[] => {
    const text = acts.ask?.line;
    if (last.value || !text) return [];
    return [
      ConversationBlocks.bareOf({
        id: `closing:${text}`,
        text,
        ...filled({ answers: answersOf(presses.value, acts.failure) }),
      }),
    ];
  };

  const blocks = computed((): ConversationBlock[] => [
    ...thread.value.blocks.map((block) => {
      const said = block.kind === "said" && lines.value.get(block.key);
      return said ? { ...block, ...filled({ answers: answersOf(labelsOf(said), failureOf(said)) }) } : block;
    }),
    ...closing(),
  ]);

  const turns = computed(() => blocks.value.flatMap((block) => (block.kind === "you" ? [block.turn] : [])));
  const pending = computed(() => delivery.sent.filter((one) => one.key === key.value && !hasLanded(one, turns.value)));

  const agent = computed(() => ({
    ...agentOf(ownerOf()),
    ...(isLive.value ? { asleep: false, state: "working" as const } : {}),
  }));

  const pick = (block: string, label: string): void => {
    const said = lines.value.get(block);
    const card = said && cardOf(said);
    if (card) void needs.reply(card, { pick: label });
    else if (isAsking.value) void talk.say(label);
    else acts.ask?.acts.find((one) => one.label === label)?.run();
  };

  return {
    pick,
    steps,
    talk: talkOf({
      agent,
      blocks,
      canOpen: computed(() => steps.value.length > 0),
      conversation: computed(() => ownerOf().key),
      doing: computed(() => ({ key: "steps", turns: [] })),
      hears: true,
      isBusy: isLive,
      isRead: computed(() => talk.isRead),
      isResting: computed(() => !isLive.value),
      isTyping: computed(() => !!line.value),
      key,
      line,
      pending,
    }),
  };
};
