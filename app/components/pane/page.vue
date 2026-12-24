<script lang="ts" setup>
const { conversation, slug } = defineProps<{ conversation?: string; slug: string }>();
const emit = defineEmits<{ close: [] }>();

const sc = useSidecar();
const meta = computed(() => sc.catalogue.value.find((one) => one.slug === slug));
const title = computed(() => meta.value?.title || deslug(slug));
</script>

<template>
  <aside class="beside" :aria-label="title">
    <PaneHead back="Fold back" :title="title" @back="emit('close')" />
    <div class="read" :data-kind="meta?.kind">
      <WebReader v-if="meta?.kind === 'web' && conversation" :conversation="conversation" :slug="slug" />
      <ArtifactReader v-else-if="conversation" :conversation="conversation" :slug="slug" />
      <ArtifactFrame v-else :slug="slug" />
    </div>
  </aside>
</template>

<style scoped>
.beside {
  @apply flex min-h-0 min-w-0 flex-col;
}

.read {
  @apply min-h-0 flex-1 overflow-y-auto pb-(--float-clear);
}

.read[data-kind="web"] {
  @apply flex overflow-hidden p-0;
}
</style>
