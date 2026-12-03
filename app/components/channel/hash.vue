<script lang="ts" setup>
import { Hash } from "@lucide/vue";

const { slug } = defineProps<{ slug: string }>();

const sc = useSidecar();

const domain = computed(() => {
  const task = Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === slug)?.task;
  return task && Workstreams.isDomain(task) ? task : undefined;
});
</script>

<template>
  <span v-if="domain" class="emoji" aria-hidden="true">{{ Workstreams.emojiOf(domain) }}</span>
  <UiIcon v-else :icon="Hash" size="md" />
</template>

<style scoped>
.emoji {
  @apply inline-flex size-4.5 flex-none items-center justify-center ink-text-body;
}
</style>
