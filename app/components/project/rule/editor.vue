<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";

const model = defineModel<string>({ required: true });

const {
  draftTip = "Agents do not load it until you use it or edit it",
  isDraft = false,
  isDrafting = false,
  isLocked = false,
  isSaved = false,
  isShowingReceipts = false,
  meta = "",
  title,
} = defineProps<{
  draftTip?: string;
  isDraft?: boolean;
  isDrafting?: boolean;
  isLocked?: boolean;
  isSaved?: boolean;
  isShowingReceipts?: boolean;
  meta?: string;
  title: string;
}>();
</script>

<template>
  <section class="editor" :aria-label="title">
    <header class="head">
      <slot name="lead" />
      <span class="title">{{ title }}</span>
      <Tooltip v-if="isDraft" :label="draftTip">
        <span class="draft">Draft</span>
      </Tooltip>
      <span v-if="isLocked" class="lock"><Icon name="lock" :size="12" />Read only</span>
      <span class="meta">{{ meta }}</span>
      <span v-if="isSaved" class="saved" role="status">Saved</span>
      <slot name="actions" />
    </header>
    <slot name="band" />
    <slot name="above" />
    <textarea
      v-if="!isShowingReceipts"
      v-model="model"
      class="text"
      :class="{ breathe: isDrafting && !model }"
      :aria-label="title"
      :data-locked="isLocked"
      :readonly="isLocked || isDrafting"
      spellcheck="false"
    />
    <slot name="foot" />
  </section>
</template>

<style scoped>
.editor {
  @apply flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-lg border border-line bg-surface;
}

.head {
  @apply flex h-11 flex-none items-center gap-2 border-b border-b-line pr-2 pl-3.5;
}

.title {
  @apply flex-none ink-text-body font-medium;
}

.draft {
  @apply flex-none rounded-full border border-dashed border-line-strong px-1.75 py-px ink-text-meta font-medium tracking-wider text-ink-secondary;
}

.lock {
  @apply inline-flex flex-none items-center gap-1.25 ink-text-caption font-medium text-ink-secondary;
}

.meta {
  @apply min-w-0 flex-1 truncate ink-text-meta text-ink-secondary;
}

.saved {
  @apply flex-none ink-text-caption text-ink-secondary;
}

.text {
  @apply min-h-0 flex-1 resize-none border-0 bg-transparent px-4.5 py-3.5 ink-text-meta font-mono leading-relaxed text-ink outline-none;
}

.text[data-locked="true"] {
  @apply text-ink-secondary;
}
</style>
