<script lang="ts" setup>
import { ChevronDown, ChevronRight } from "@lucide/vue";
import type { NoticeAim } from "~/stores/notices";
import type { Mark, OrgConversation } from "~/utils/org";

const {
  aim,
  depth = 0,
  faces = [],
  hasChevron = true,
  isDraft = false,
  isFront = false,
  isLeads = false,
  isOpen = false,
  isProject = false,
  mark,
  name,
  tag,
  tagTip,
  tip,
} = defineProps<{
  aim?: NoticeAim;
  depth?: number;
  faces?: OrgConversation[];
  hasChevron?: boolean;
  isDraft?: boolean;
  isFront?: boolean;
  isLeads?: boolean;
  isOpen?: boolean;
  isProject?: boolean;
  mark?: Mark;
  name: string;
  tag?: string;
  tagTip?: string;
  tip?: string;
}>();
const emit = defineEmits<{ fold: []; name: [] }>();
</script>

<template>
  <div
    class="head"
    role="treeitem"
    :aria-expanded="hasChevron ? isOpen : undefined"
    :data-depth="depth"
    :data-draft="isDraft"
    :data-front="isFront"
    :data-mark="mark"
    :data-project="isProject"
  >
    <OrgGuides :depth="depth" />
    <span v-if="isFront" class="bar" aria-hidden="true" />
    <button
      v-if="hasChevron"
      class="chevron plain-button focusable"
      type="button"
      :aria-label="isOpen ? 'Fold' : 'Open'"
      :data-tip="isOpen ? 'Fold' : 'Open'"
      @click.stop="emit('fold')"
    >
      <UiIcon :icon="isOpen ? ChevronDown : ChevronRight" size="xs" />
    </button>
    <span v-else class="no-chevron" aria-hidden="true" />
    <slot name="lead" />
    <button class="name plain-button focusable" type="button" :data-tip="tip" @click="emit('name')">{{ name }}</button>
    <slot />
    <span v-if="tag" class="tag" :data-tip="tagTip">{{ tag }}</span>
    <OrgFaces v-if="faces.length" :is-leads="isLeads" :rows="faces" />
    <span v-if="mark" class="end"><OrgMarkPress :aim="aim" :mark="mark" /></span>
  </div>
</template>

<style scoped>
.head {
  @apply relative isolate box-border flex h-7 flex-none items-center gap-1.5 rounded-lg pr-2 pl-1.5;
}

.head::before {
  @apply pointer-events-none absolute inset-y-0 right-0 left-0 -z-1 rounded-lg content-[''];
}

.head[data-project="true"] {
  @apply h-7.5 pl-1;
}

.head[data-depth="1"] {
  @apply pl-8.25;
}

.head[data-depth="2"] {
  @apply pl-15.25;
}

.head[data-draft="true"]::before {
  @apply border border-dashed border-border-strong;
}

.head[data-depth="1"]::before {
  @apply left-5;
}

.head[data-depth="2"]::before {
  @apply left-12;
}

@media (hover: hover) and (pointer: fine) {
  .head:hover::before {
    @apply bg-sunken;
  }
}

.bar {
  @apply absolute top-1.5 bottom-1.5 left-0 w-0.5 rounded-xs bg-fg;
}

.head[data-depth="1"] .bar {
  @apply left-5.5;
}

.head[data-depth="2"] .bar {
  @apply left-12.5;
}

.chevron {
  @apply inline-flex h-5 w-3.25 flex-none items-center justify-center border-0 bg-transparent p-0 text-muted;
}

.no-chevron {
  @apply w-3.25 flex-none;
}

.name {
  @apply h-6.5 min-w-0 flex-1 truncate border-0 bg-transparent p-0 text-left typo-caption font-semibold text-fg;
}

.head[data-project="true"] .name {
  @apply typo-body font-bold;
}

.head[data-front="true"] .name {
  @apply font-bold;
}

.head[data-mark="raised"] .name {
  @apply text-error;
}

.tag {
  @apply flex-none typo-mono-micro font-medium text-muted;
}

.end {
  @apply inline-flex size-3 flex-none items-center justify-center;
}
</style>
