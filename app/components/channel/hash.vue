<script lang="ts" setup>
import { Icon } from "@cela/design";

const { slug } = defineProps<{ slug: string }>();

const sidecar = $sidecar();

// A domain's channel takes the domain's Ink icon, as its tree row draws it, and any other channel a hash.
const mark = computed(() => {
  const meta = Tasks.withDomains(sidecar.catalogue).find((one) => one.slug === slug);
  if (!meta?.task || !Workstreams.isDomain(meta.task)) return "hash";
  return NameIcon.pick({ emoji: meta.task.emoji, icon: meta.task.icon, name: meta.title });
});
</script>

<template>
  <Icon class="mark" :name="mark" :size="12" />
</template>

<style scoped>
.mark {
  @apply flex-none text-ink-tertiary;
}
</style>
