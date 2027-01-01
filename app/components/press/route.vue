<script lang="ts" setup>
import { AgentAvatar, Button, Fold, Icon, type AskTarget } from "@cela/design";
import { textContent } from "comark/utils";
import { PressSays, type PressRoute, type PressStamp } from "~~/shared/utils/press/index.ts";
import type { PressHome, PressPick } from "~/utils/press";

defineOptions({ inheritAttrs: false });

const { press } = defineProps<{ press?: PressStamp }>();

const FIND = { all: "Find an agent, team or domain", places: "Find a team or domain" };

const frame = useChatFrame();
const card = computed(() => (press?.card.kind === "route-ask" ? press.card : undefined));
const { kickerOf, lookOf, outcome, pressing, record, seat, send, world } = usePressCard(() => press);
const channel = $channel();
const isLeads = computed(() => seat.value?.role === "PL");
const picked = ref<string>();
const placed = ref<Record<string, string>>({});
const isRead = ref(false);

const routes = computed(() => card.value?.rows ?? []);
const hand = computed(() => PressWorlds.handOf(world.value, picked.value ?? card.value?.to));
const groupsOf = (hasAgents: boolean): ReturnType<typeof PressWorlds.groupsOf> =>
  PressWorlds.groupsOf(world.value, { hasAgents, project: seat.value?.project });

const placeOf = ({ to }: PressRoute, at: number): AskTarget | undefined =>
  PressWorlds.targetOf(world.value, placed.value[at] ?? to);
const isSettled = (at: number): boolean => !!outcome.value || (record.value.rows[at]?.state ?? "failed") !== "failed";

// The ticket the app lists catches up a moment after the press, so a row just handed over keeps its place's face until then.
const homeOf = (row: PressRoute, at: number): PressHome | undefined => {
  const made = record.value.rows[at];
  const isListed = !!PressWorlds.ticketOf(world.value, row.ticket)?.task.domain;
  const landed = made?.state === "done" && !isListed ? made.channel : undefined;
  const to = isSettled(at) ? landed : (placed.value[at] ?? row.to);
  return to ? PressWorlds.homeOf(world.value, to) : undefined;
};

const left = computed(() => routes.value.filter((_, at) => !isSettled(at)).length);
const isPlaced = computed(() => routes.value.every((row, at) => isSettled(at) || !!placeOf(row, at)));

const title = computed(() => {
  const count = routes.value.length;
  if (count) return `Shall I hand over ${count === 1 ? "this ticket" : `these ${count} tickets`}?`;
  return hand.value ? `Shall I hand this to ${hand.value.name}?` : "Who should get this?";
});

const picks = computed((): PressPick[] => {
  const { NO } = PressChoices;
  if (!routes.value.length)
    return hand.value ? [{ act: "go", label: PressSays.HAND, ...filled({ to: picked.value }) }, NO] : [NO];
  if (!left.value) return [];
  const all = PressSays.handAllOf(routes.value.length, left.value);
  return isPlaced.value ? [{ act: "go", isAll: true, label: all, places: placed.value }, NO] : [NO];
});

const opening = computed(() =>
  clip(Plain.of(card.value?.handover.map((node) => textContent(node)).join(" ") ?? ""), 80),
);

const openThread = (): void => {
  if (outcome.value?.channel) channel.land({ slug: outcome.value.channel, ...filled({ thread: outcome.value.post }) });
};
</script>

<template>
  <PressCard
    v-if="card"
    v-bind="lookOf(outcome)"
    :label="kickerOf('hands over')"
    :line="card.why"
    :picks="picks"
    :title="title"
    @pick="send"
  >
    <PressTicket
      v-for="(row, at) in routes"
      :key="at"
      :above="!!at || frame?.above"
      :at="frame?.bubble.at"
      below
      :given="row.ticket"
      :home="homeOf(row, at)"
      :outcome="record.rows[at]"
    >
      <template v-if="!isSettled(at)" #detail>
        <PressPlace
          :find="FIND.places"
          :groups="groupsOf(false)"
          :left-out="placeOf(row, at) ? [placeOf(row, at)?.id ?? ''] : []"
          @pick="placed = { ...placed, [at]: $event }"
        >
          <button class="place plain-button focusable" :disabled="!!pressing" type="button">
            {{ placeOf(row, at)?.label ?? "Pick a place" }}
            <Icon name="chevronDown" :size="12" />
          </button>
        </PressPlace>
      </template>
      <template v-if="!isSettled(at) && placeOf(row, at)" #act>
        <Button
          :aria-busy="pressing?.row === at"
          :disabled="!!pressing && pressing.row !== at"
          size="sm"
          @click="send({ act: 'go', label: PressSays.HAND, row: at, to: placed[at] })"
        >
          Hand over
        </Button>
      </template>
    </PressTicket>
    <template v-if="!routes.length">
      <ConversationAttachedRow
        v-if="hand"
        :above="frame?.above"
        :at="frame?.bubble.at"
        below
        :can-open="!!outcome?.channel"
        :detail="outcome?.channel ? outcome.line : hand.says"
        :has-face="!!hand.face"
        :title="hand.name"
        @open="openThread"
      >
        <AgentAvatar v-if="hand.face" v-bind="hand.face" :size="28" />
        <Icon v-else name="hash" />
      </ConversationAttachedRow>
      <ConversationAttachedRow
        v-if="card.handover.length"
        above
        :at="frame?.bubble.at"
        below
        :detail="isRead ? undefined : opening"
        :title="`What ${hand?.name ?? 'they'} ${hand ? 'gets' : 'get'}`"
        @open="isRead = !isRead"
      >
        <Icon name="fileText" />
        <template #under>
          <Fold class="handover" :open="isRead"><slot /></Fold>
        </template>
      </ConversationAttachedRow>
    </template>
    <template v-if="isLeads && !routes.length" #buttons>
      <PressPlace :find="FIND.all" :groups="groupsOf(true)" :left-out="hand?.ids" @pick="picked = $event">
        <Button class="who" :data-first="!hand" size="lg" :variant="hand ? 'secondary' : 'primary'">
          {{ hand ? "Someone else" : "Pick who" }}
        </Button>
      </PressPlace>
    </template>
  </PressCard>
  <slot v-else />
</template>

<style scoped>
.who[data-first="true"] {
  @apply -order-1;
}

.place {
  @apply relative z-1 inline-flex max-w-full items-center gap-1 rounded-sm border-0 bg-transparent p-0 ink-text-small text-ink-secondary;
}

.handover {
  @apply text-pretty;
}

.handover[data-open="true"] {
  @apply pt-2 pb-(--stamp-line,0px);
}

.handover :deep(:is(p, ul, ol)) {
  @apply m-0;
}

.handover :deep(:is(p, ul, ol) + *) {
  @apply mt-2;
}

.handover :deep(:is(ul, ol)) {
  @apply list-disc pl-4.5;
}

.handover :deep(a) {
  @apply text-ink underline underline-offset-2;
}
</style>
