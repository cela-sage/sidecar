<script lang="ts" setup>
const { conversation } = defineProps<{ conversation: string }>();

const sc = useSidecar();
const tree = useOrgTree();
const talker = useTalker(() => conversation);

const since = computed(() => {
  const { startedAt } = sc.sessions.value.find((one) => one.key === conversation) ?? {};
  return startedAt && !talker.value.isAsleep ? When.span(Date.now() - startedAt) : "";
});
const seat = computed(() => Org.seatOf(tree.value, conversation));
const line = computed(() => {
  if (talker.value.isAsleep) return [seat.value, "asleep"].filter(Boolean).join(", ");
  return [seat.value, since.value && `${seat.value ? "on" : "On"} this for ${since.value}`].filter(Boolean).join(", ");
});
</script>

<template>
  <div class="who">
    <span class="name">{{ talker.name }}</span>
    <span v-if="line" class="line">{{ line }}</span>
  </div>
</template>

<style scoped>
.who {
  @apply flex min-w-0 flex-col gap-0.5 px-2 pt-2 pb-2.5;
}

.name {
  @apply truncate ink-text-body font-medium text-ink;
}

.line {
  @apply truncate ink-text-small text-ink-secondary;
}
</style>
