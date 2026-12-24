<script lang="ts" setup>
const { isHeard = false } = defineProps<{
  /** The prompt already speaks to whoever asks. */
  isHeard?: boolean;
}>();

const MORNING = { from: 5, to: 12 };

const chief = $chief();
const needs = $needs();
const round = $round();
const el = useTemplateRef<HTMLElement>("el");

const hello = computed(() => {
  const hour = new Date(round.at).getHours();
  return hour >= MORNING.from && hour < MORNING.to ? "morning! " : "";
});
const line = computed(() =>
  round.total === 1 ? "one thing needs you" : `${round.total} things need you, one at a time`,
);

watch(
  () => chief.newsAsked,
  () => void nextTick(() => el.value?.scrollIntoView({ block: "nearest" })),
  { immediate: true },
);
</script>

<template>
  <div ref="el" class="news" data-region="chief-news">
    <ChiefWelcome v-if="chief.firstStatus" :status="chief.firstStatus" />
    <ConversationBubble v-if="round.total" :has-below="!!needs.here.finished.length" side="theirs">
      {{ hello }}{{ line }}
    </ConversationBubble>
    <ChiefFinished v-if="needs.here.finished.length" :cards="needs.here.finished" :has-above="!!round.total" />
    <ChiefTold v-if="round.told" :key="round.told.card.id" :told="round.told" />
    <ChiefAsk v-if="round.current" :key="round.current.id" :card="round.current" :is-heard="isHeard" />
    <ConversationBubble v-else-if="round.total" class="arrives" side="theirs">that was the last one</ConversationBubble>
    <ChiefRest v-if="round.rest.length" :cards="round.rest" @next="round.skip" />
  </div>
</template>

<style scoped>
.news {
  @apply flex flex-col gap-1;
}

.arrives {
  animation: bubble-in var(--duration-slow) var(--ease-out) both;
}
</style>
