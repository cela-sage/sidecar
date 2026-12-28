<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import type { Mark, OrgConversation } from "~/utils/org/seat";

const {
  depth = 0,
  faces = [],
  hasChevron = true,
  isDraft = false,
  isFront = false,
  isOpen = false,
  kind,
  mark,
  name,
  tag,
  tagTip,
  tip,
} = defineProps<{
  depth?: number;
  faces?: OrgConversation[];
  hasChevron?: boolean;
  isDraft?: boolean;
  isFront?: boolean;
  isOpen?: boolean;
  kind: "project" | "domain";
  mark?: Mark;
  name: string;
  tag?: string;
  tagTip?: string;
  tip?: string;
}>();
const emit = defineEmits<{ fold: []; name: [] }>();

const color = computed(() =>
  faces.map(({ agent, name, role }) => agent && faceOf({ ...agent, name, role }).color).find(Boolean),
);
</script>

<template>
  <div
    class="head"
    role="treeitem"
    :aria-expanded="hasChevron ? isOpen : undefined"
    :data-depth="depth"
    :data-draft="isDraft"
    :data-folds="hasChevron"
    :data-front="isFront"
    :data-kind="kind"
    :data-mark="mark"
  >
    <span v-if="$slots.lead" class="lead" aria-hidden="true"><slot name="lead" /></span>
    <Tooltip class="fill" :label="tip ?? ''" :open="tip ? undefined : false">
      <button class="name plain-button focusable" type="button" @click="emit('name')">{{ name }}</button>
    </Tooltip>
    <slot />
    <Tooltip v-if="tag" :label="tagTip ?? ''" :open="tagTip ? undefined : false">
      <span class="tag">{{ tag }}</span>
    </Tooltip>
    <OrgFaces v-if="faces.length" :rows="faces" />
    <Tooltip v-if="hasChevron" :label="isOpen ? 'Fold' : 'Open'">
      <IconButton
        class="chevron"
        :data-open="isOpen"
        icon="chevronRight"
        :label="isOpen ? 'Fold' : 'Open'"
        size="sm"
        @click.stop="emit('fold')"
      />
    </Tooltip>
    <OrgDot v-if="mark && (Org.isNews(mark) || Org.isLive(mark))" class="end" :color="color" :mark="mark" />
  </div>
</template>

<style scoped>
.fill {
  @apply flex min-w-0 flex-1;
}

.head {
  @apply relative box-border flex min-h-9 flex-none items-center gap-2.5 rounded-lg px-2 text-ink-secondary transition-colors duration-quick ease-out;
}

.head[data-depth="1"] {
  @apply pl-7;
}

.head[data-draft="true"] {
  @apply border border-dashed border-line-strong;
}

.head[data-front="true"] {
  @apply bg-surface-raised text-ink;
}

.lead {
  @apply grid size-4 flex-none place-items-center text-ink-tertiary;
}

.chevron {
  @apply opacity-0 transition-opacity duration-instant ease-out;
}

.head[data-closed="true"] :is(.chevron, .end) {
  @apply opacity-0;
}

.chevron[data-open="true"] :deep(svg) {
  @apply rotate-90;
}

.chevron:is([data-open="false"], :focus-visible) {
  @apply opacity-100;
}

@media (hover: hover) and (pointer: fine) {
  .head:not([data-front="true"]):hover {
    @apply bg-surface-raised text-ink;
  }

  .head:hover .chevron {
    @apply opacity-100;
  }
}

.name {
  @apply h-9 min-w-0 flex-1 truncate border-0 bg-transparent p-0 text-left ink-text-body text-inherit;
}

.head[data-kind="domain"] {
  @apply mt-3 text-ink-tertiary;
}

.head[data-kind="domain"] .name {
  @apply ink-text-small;
}

.head[data-kind="domain"]:is([data-front="true"], :hover) {
  @apply text-ink;
}

.head[data-kind="project"] .name {
  @apply font-medium;
}

.tag {
  @apply flex-none ink-text-meta text-ink-secondary;
}

@container side (max-width: 9rem) {
  .head[data-depth] {
    @apply justify-center px-0;
  }

  .head > :not(.lead, .end) {
    @apply hidden;
  }

  .end {
    @apply absolute top-1.5 right-2;
  }

  .head[data-kind="domain"] {
    @apply mt-0 h-3 min-h-0;
  }
}
</style>
