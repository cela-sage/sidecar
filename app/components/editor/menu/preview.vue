<script lang="ts" setup>
import { AgentCard, BoardCard, Popover } from "@cela/design";

const { anchor, line, value, variant } = defineProps<{
  anchor: HTMLElement;
  line: string;
  value?: string;
  variant: "catalog" | "turn";
}>();

interface Sample {
  id: string;
  kind: "agent" | "ticket";
}

const SAMPLED = /^::(agent|ticket)\{id="([^"]+)"\}/;

const isOpen = ref(true);

// An example names no real ticket or agent, and the chat's card draws an id it can't find as text, so the catalog draws
// the card a slash inserts with sample fields.
const sample = computed((): Sample | undefined => {
  const [, kind, id = ""] = (variant === "catalog" && SAMPLED.exec(value ?? "")) || [];
  return kind === "agent" || kind === "ticket" ? { id, kind } : undefined;
});

watch(
  () => anchor,
  () => (isOpen.value = true),
);
</script>

<template>
  <Popover v-model:open="isOpen" align="start" :anchor="anchor" :gap="12" side="right">
    <div class="preview" :data-variant="variant" role="tooltip">
      <div v-if="sample" class="drawn">
        <BoardCard
          v-if="sample.kind === 'ticket'"
          :id="sample.id"
          badge="Backlog"
          team="# its team"
          title="Its title"
        />
        <AgentCard v-else activity="What it is doing" :name="sample.id" state="working" title="Its seat" />
      </div>
      <div v-else-if="value" class="drawn"><MarkdownMessage :value="value" /></div>
      <p class="line">{{ line }}</p>
    </div>
  </Popover>
</template>

<style scoped>
.preview {
  @apply pointer-events-none flex flex-col;
}

.preview[data-variant="catalog"] {
  @apply w-66 gap-2.5 p-2.5;
}

.preview[data-variant="turn"] {
  @apply w-75 gap-2 px-3.5 py-3;
}

.preview[data-variant="catalog"] .drawn {
  @apply rounded-md bg-canvas p-2.5;
  --ink-fill: var(--surface-raised);
}

.drawn :deep(.ink-card) {
  @apply max-w-full;
}

.line {
  @apply m-0 ink-text-caption text-ink-secondary;
}

.preview[data-variant="catalog"] .line {
  @apply px-1 pb-0.5;
}
</style>
