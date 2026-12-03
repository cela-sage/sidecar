<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";

const { conversation, slug } = defineProps<{ conversation?: string; slug: string }>();

const sc = useSidecar();
const ticket = $ticket();

const meta = computed(() => sc.catalogue.value.find((one) => one.slug === slug));
</script>

<template>
  <aside class="beside" :aria-label="meta?.title || deslug(slug)">
    <header class="top">
      <h2 class="name ink-text-body font-medium">{{ meta?.title || deslug(slug) }}</h2>
      <Tooltip label="Close">
        <IconButton icon="x" label="Close" size="sm" @click="ticket.beside = undefined" />
      </Tooltip>
    </header>
    <div class="read" :data-kind="meta?.kind">
      <WebReader v-if="meta?.kind === 'web' && conversation" :conversation="conversation" :slug="slug" />
      <ArtifactReader v-else-if="conversation" :conversation="conversation" :slug="slug" />
      <ArtifactFrame v-else :slug="slug" />
    </div>
  </aside>
</template>

<style scoped>
.beside {
  @apply flex min-h-0 min-w-0 flex-col border-l border-l-line;
}

.top {
  @apply flex h-11 flex-none items-center gap-2 border-b border-b-line pr-2 pl-4;
}

.name {
  @apply m-0 min-w-0 flex-1 truncate;
}

.read {
  @apply min-h-0 flex-1 overflow-y-auto pb-(--float-clear);
}

.read[data-kind="web"] {
  @apply flex overflow-hidden p-0;
}
</style>
