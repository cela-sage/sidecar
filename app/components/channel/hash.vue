<script lang="ts" setup>
const { slug } = defineProps<{ slug: string }>();

const sc = useSidecar();

const domain = computed(() => {
  const task = Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === slug)?.task;
  return task && Workstreams.isDomain(task) ? task : undefined;
});
</script>

<template>
  <span v-if="domain" class="emoji" aria-hidden="true">{{ Workstreams.emojiOf(domain) }}</span>
  <span v-else class="mark" aria-hidden="true">#</span>
</template>

<style scoped>
.mark {
  @apply inline-flex w-3.5 flex-none justify-center font-mono;
}

.emoji {
  @apply inline-flex size-4.5 flex-none items-center justify-center ink-text-body;
}
</style>
