<script lang="ts" setup>
const chief = $chief();
const needs = $needs();
const el = useTemplateRef<HTMLElement>("el");

const count = computed(() => needs.here.count);
const line = computed(() => (count.value === 1 ? "One thing needs you" : `${count.value} things need you`));

watch(
  () => chief.newsAsked,
  () => void nextTick(() => el.value?.scrollIntoView({ block: "nearest" })),
  { immediate: true },
);
</script>

<template>
  <div ref="el" class="news" data-region="chief-news">
    <ChiefWelcome v-if="chief.firstStatus" :status="chief.firstStatus" />
    <ConversationBubble v-if="count" is-rich side="theirs">
      <p class="line">{{ line }}</p>
      <ul class="people" aria-label="What needs you">
        <ChiefNeed v-for="card in needs.here.cards" :key="card.id" :card="card" />
        <ChiefSignOff v-for="meta in needs.here.signOffs" :key="meta.slug" :meta="meta" />
      </ul>
    </ConversationBubble>
  </div>
</template>

<style scoped>
.news {
  @apply flex flex-col gap-1;
}

.line {
  @apply m-0;
}

.people {
  @apply m-0 mt-1.5 -mr-2.5 mb-0.5 -ml-2.5 flex list-none flex-col overflow-hidden rounded-lg bg-surface p-0 [--ink-fill:var(--surface-raised)];
}
</style>
