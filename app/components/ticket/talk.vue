<script lang="ts" setup>
import { Agent } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
import type { Speaker } from "~/utils/channel/cast";
import type { EscalationCard } from "~/utils/notice/card/kind";
import { TicketThread, type TicketSaid } from "~/utils/ticket/thread";
import type { TaskMeta } from "~/utils/workstream/look";
import type { QuestionOption } from "~~/shared/types/question";
import type { TicketComment } from "~~/shared/types/ticket";

const { meta, owner } = defineProps<{ meta: TaskMeta; owner: Speaker }>();

const sidecar = $sidecar();
const { needs } = $notice();
const { acts, talk } = $board();
const { isLive, line, steps } = useTicketSteps(() => meta);
const face = computed(() => ({
  ...agentOf(owner),
  ...(isLive.value ? { asleep: false, state: "working" as const } : {}),
}));

const cast = computed(() => ChannelCast.castOf({ members: [], removed: [] }, sidecar.sessions));

type SaidBy = Pick<TicketComment, "from" | "key" | "who">;

// What moved a ticket keeps a name or only a role, and a role is whoever holds that seat over it.
const knownAs = ({ from, key, who }: SaidBy): Speaker | undefined => {
  if (key) return cast.value.get(key);
  if (from) return [...cast.value.values()].find((one) => one.name === from || one.work === from);
  if (who === "YOU" || who === "UNSEATED") return undefined;
  return cast.value.get(TicketOwner.seated({ home: meta.task, role: who, sessions: sidecar.sessions })?.key ?? "");
};

const speakerOf = (by: SaidBy): Speaker => {
  const { from, key, who } = by;
  if (who === "YOU") return ChannelCast.you;
  const known = knownAs(by);
  if (known) return known;
  const name = from ?? (who === "UNSEATED" ? "An agent" : ROLE_NAME[who]);
  return { isMember: false, key: key ?? "", kind: "agent", name, presence: "removed", work: "" };
};

const items = computed(() =>
  TicketThread.of({
    chat: talk.chat.turns,
    comments: talk.said,
    entries: talk.entries,
    isWriting: talk.isWriting,
    meta,
    owner,
    placeOf: (slug) => Tasks.nameOf(sidecar.catalogue, slug).name,
    speakerOf,
  }),
);

const last = computed(() => (line.value ? undefined : TicketThread.lastOf(items.value)));

const isAsking = computed(
  () => talk.isDrafting && !talk.isWriting && !!last.value?.options.length && items.value.at(-1)?.id === last.value.id,
);
const presses = computed((): QuestionOption[] => (acts.ask?.acts ?? []).map(({ label }) => ({ label })));

const cardOf = ({ asks }: TicketSaid): EscalationCard | undefined =>
  needs.here.cards.find((one): one is EscalationCard => one.kind === "escalation" && one.thread === asks);

const answersOf = (item: TicketSaid): QuestionOption[] => {
  if (item.asks) return (cardOf(item)?.options ?? []).map((label) => ({ label }));
  if (item.id !== last.value?.id) return [];
  return isAsking.value ? item.options.map((label) => ({ label })) : presses.value;
};

// Where nobody has just spoken, whoever has the ticket asks what the presses answer.
const closing = computed((): TicketSaid | undefined => {
  if (last.value || !acts.ask?.line) return undefined;
  return {
    asks: undefined,
    at: "",
    attachments: [],
    hasAbove: false,
    hasBelow: false,
    id: "closing",
    isNamed: false,
    isRead: false,
    kind: "said",
    options: [],
    speaker: owner,
    text: acts.ask.line,
  };
});

const press = (label: string): void => acts.ask?.acts.find((one) => one.label === label)?.run();

const pick = (item: TicketSaid, label: string): void => {
  const card = cardOf(item);
  if (card) void needs.reply(card, { pick: label });
  else if (isAsking.value) void talk.say(label);
  else press(label);
};
</script>

<template>
  <TransitionGroup aria-label="What was said on this ticket" class="talk" name="said" role="log" tag="div">
    <template v-for="item in items" :key="item.id">
      <TicketSaid
        v-if="item.kind === 'said'"
        :answers="answersOf(item)"
        :cast="cast"
        :data-follows="item.hasAbove"
        :failure="item.id === last?.id ? acts.failure : undefined"
        :item="item"
        @pick="pick(item, $event)"
      />
      <ChannelNote v-else :item="item" />
    </template>
    <ConversationNow
      v-if="line"
      key="now"
      :agent="face"
      :can-open="!!steps.length"
      :color="Agent.colorOf(face)"
      :is-live="isLive"
      :line="line"
    >
      <TicketSteps :steps="steps" />
    </ConversationNow>
    <TicketSaid
      v-if="closing"
      key="closing"
      :answers="presses"
      :cast="cast"
      :failure="acts.failure"
      :item="closing"
      @pick="press"
    />
  </TransitionGroup>
</template>

<style scoped>
.talk {
  @apply flex flex-col gap-3.5;
}

.talk > [data-follows="true"] {
  @apply -mt-2.75;
}

/* Your own words are there from the press, so the stored ones take their place without a move. */
.said-enter-active:not([data-side="mine"]) {
  animation: bubble-in var(--duration-slow) var(--ease-out) both;
}

.said-leave-active {
  @apply hidden;
}
</style>
