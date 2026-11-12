<script lang="ts" setup>
import { Lock } from "@lucide/vue";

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
      <span class="title">{{ title }}</span>
      <span v-if="isDraft" class="draft" :data-tip="draftTip">Draft</span>
      <span v-if="isLocked" class="lock"><UiIcon :icon="Lock" size="xs" />Read only</span>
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
      :class="{ shimmer: isDrafting && !model }"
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
  @apply flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-box border border-border bg-raised;
}

.head {
  @apply flex h-11 flex-none items-center gap-2 border-b border-b-border pr-2 pl-3.5;
}

.title {
  @apply flex-none typo-body font-bold;
}

.draft {
  @apply flex-none rounded-full border border-dashed border-border-strong px-1.75 py-px typo-mono-nano font-semibold tracking-wider text-muted;
}

.lock {
  @apply inline-flex flex-none items-center gap-1.25 typo-caption font-semibold text-muted;
}

.meta {
  @apply min-w-0 flex-1 truncate typo-mono-micro text-muted;
}

.saved {
  @apply flex-none typo-caption text-muted;
}

.text {
  @apply min-h-0 flex-1 resize-none border-0 bg-transparent px-4.5 py-3.5 typo-mono-meta font-mono leading-relaxed text-fg outline-none;
}

.text[data-locked="true"] {
  @apply text-muted;
}
</style>
