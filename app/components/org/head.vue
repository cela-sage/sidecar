<script lang="ts" setup>
import { type Agent, Icon, Tooltip } from "@cela/design";
import type { NoticeAim } from "~/stores/notices";
import type { Mark, OrgConversation } from "~/utils/org";

const {
  aim,
  color,
  depth = 0,
  faces = [],
  hasChevron = true,
  isDraft = false,
  isFront = false,
  isOpen = false,
  kind = "team",
  mark,
  markLabel,
  name,
  tag,
  tagTip,
  tip,
} = defineProps<{
  aim?: NoticeAim;
  color?: Agent.Color;
  depth?: number;
  faces?: OrgConversation[];
  hasChevron?: boolean;
  isDraft?: boolean;
  isFront?: boolean;
  isOpen?: boolean;
  kind?: "project" | "domain" | "team";
  mark?: Mark;
  markLabel?: string;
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
    :data-folds="hasChevron"
    :data-front="isFront"
    :data-kind="kind"
    :data-mark="mark"
  >
    <span class="lead" :data-bare="!$slots.lead">
      <span class="glyph" aria-hidden="true"><slot name="lead" /></span>
      <button
        v-if="hasChevron"
        class="chevron plain-button focusable"
        type="button"
        :aria-label="isOpen ? 'Fold' : 'Open'"
        :data-open="isOpen"
        @click.stop="emit('fold')"
      >
        <Icon name="chevronRight" :size="12" />
      </button>
    </span>
    <Tooltip class="fill" :label="tip ?? ''" :open="tip ? undefined : false">
      <button class="name plain-button focusable" type="button" @click="emit('name')">{{ name }}</button>
    </Tooltip>
    <slot />
    <Tooltip v-if="tag" :label="tagTip ?? ''" :open="tagTip ? undefined : false">
      <span class="tag">{{ tag }}</span>
    </Tooltip>
    <OrgFaces v-if="faces.length" :rows="faces" />
    <span v-if="mark" class="end"><OrgMarkPress :aim="aim" :color="color" :label="markLabel" :mark="mark" /></span>
  </div>
</template>

<style scoped>
.fill {
  @apply flex min-w-0 flex-1;
}

.head {
  @apply relative box-border flex h-7.5 flex-none items-center gap-2 rounded-md px-2 text-ink-secondary transition-colors duration-quick ease-out;
}

.head[data-depth="1"] {
  @apply pl-6;
}

.head[data-depth="2"] {
  @apply pl-10;
}

.head[data-depth="3"] {
  @apply pl-14;
}

.head[data-draft="true"] {
  @apply border border-dashed border-line-strong;
}

.head[data-front="true"] {
  @apply bg-surface-raised text-ink;
}

.lead {
  @apply grid size-4 flex-none place-items-center text-ink-secondary;
}

.lead > * {
  @apply col-start-1 row-start-1 transition-opacity duration-instant ease-out;
}

.glyph {
  @apply inline-grid place-items-center ink-text-caption;
}

.chevron {
  @apply inline-grid size-4 place-items-center border-0 bg-transparent p-0 text-ink-secondary opacity-0;
}

.chevron[data-open="true"] :deep(svg) {
  @apply rotate-90;
}

.chevron:focus-visible,
.lead[data-bare="true"] .chevron {
  @apply opacity-100;
}

@media (hover: hover) and (pointer: fine) {
  .head:not([data-front="true"]):hover {
    @apply bg-surface-raised text-ink;
  }

  /* A hidden glyph still paints over the chevron, so it would take the chevron's click. */
  .head[data-folds="true"]:hover .glyph {
    @apply pointer-events-none opacity-0;
  }

  .head[data-folds="true"]:hover .chevron {
    @apply opacity-100;
  }
}

.name {
  @apply h-7.5 min-w-0 flex-1 truncate border-0 bg-transparent p-0 text-left ink-text-small text-inherit;
}

.head[data-kind="domain"] {
  @apply mt-2.5 h-7 text-ink-tertiary;
}

.head[data-kind="domain"] .name {
  @apply h-7 ink-text-caption;
}

.head[data-kind="project"] .name,
.head[data-front="true"] .name {
  @apply font-medium;
}

.head[data-mark="raised"] .name,
.head[data-kind="team"][data-mark="unseen"] .name {
  @apply font-medium text-ink;
}

.tag {
  @apply flex-none ink-text-meta text-ink-secondary;
}

.end {
  @apply inline-flex size-3 flex-none items-center justify-center;
}

.head[data-mark="idle"] .end {
  @apply invisible;
}
</style>
