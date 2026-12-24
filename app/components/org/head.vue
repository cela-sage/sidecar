<script lang="ts" setup>
import { IconButton, Tooltip, type Agent } from "@cela/design";
import { MARK_LABEL } from "~/components/org/mark/index.vue";
import type { Mark, OrgConversation } from "~/utils/org/seat";

const {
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
    <span v-if="mark && mark !== 'idle'" class="end">
      <Tooltip :label="markLabel ?? MARK_LABEL[mark]"
        ><OrgMark :color="color" :label="markLabel" :mark="mark"
      /></Tooltip>
    </span>
  </div>
</template>

<style scoped>
.fill {
  @apply flex min-w-0 flex-1;
}

.head {
  @apply relative box-border flex min-h-9 flex-none items-center gap-2.5 rounded-md px-2 text-ink-secondary transition-colors duration-quick ease-out;
}

.head[data-depth="1"] {
  @apply pl-3;
}

.head[data-depth="2"] {
  @apply pl-8;
}

.head[data-depth="3"] {
  @apply pl-12;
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

.head[data-kind="domain"]:is([data-front="true"], :hover) {
  @apply text-ink;
}

.head[data-kind="project"] .name {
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

  /* A team is only its name, so among faces it shows while something in it waits or it is the one open. */
  .head[data-kind="team"]:not([data-front="true"], :has(.end)) {
    @apply hidden;
  }
}
</style>
