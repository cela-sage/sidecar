<script lang="ts" setup>
import { Icon } from "@cela/design";

const { slug } = defineProps<{ slug: string }>();

const sc = useSidecar();

const domain = computed(() => {
  const task = Tasks.withDomains(sc.catalogue.value).find((one) => one.slug === slug)?.task;
  return task && Workstreams.isDomain(task) ? task : undefined;
});
</script>

<template>
  <span v-if="domain" class="emoji" aria-hidden="true">{{ Workstreams.emojiOf(domain) }}</span>
  <Icon v-else class="mark" name="hash" :size="12" />
</template>

<style scoped>
.mark {
  @apply flex-none text-ink-tertiary;
}

.emoji {
  @apply inline-flex size-4.5 flex-none items-center justify-center ink-text-body;
}
</style>
