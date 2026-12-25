<script lang="ts" setup>
import { Button, Icon, IconButton, Tooltip } from "@cela/design";
import type { RuleRow } from "~/composables/permission";

const { isAdded, row } = defineProps<{ isAdded: boolean; row: RuleRow }>();
const emit = defineEmits<{ remove: []; undo: [] }>();
</script>

<template>
  <div class="row" :data-added="isAdded" :data-gone="row.isGone">
    <template v-if="row.isGone">
      <span class="removed" role="status">
        Removed
        <span class="rule-text">{{ row.rule }}</span>
      </span>
      <Button class="undo" size="sm" variant="ghost" @click="emit('undo')">Undo</Button>
    </template>
    <template v-else>
      <span v-if="row.place === 'managed'" class="lock" role="img" aria-label="Locked">
        <Icon name="lock" :size="12" />
      </span>
      <span class="rule-text grow">{{ row.rule }}</span>
      <Tooltip :label="SessionRules.places[row.place].path">
        <span class="source" tabindex="0">{{ SessionRules.places[row.place].name }}</span>
      </Tooltip>
      <Tooltip v-if="row.place !== 'managed'" class="x" label="Remove">
        <IconButton icon="x" label="Remove" size="sm" @click="emit('remove')" />
      </Tooltip>
    </template>
  </div>
</template>

<style scoped>
.row {
  @apply flex h-8.5 flex-none items-center gap-2 rounded-md px-2;
  transition: background-color var(--duration-base) var(--ease-out);
}

.row[data-gone="true"],
.row[data-added="true"] {
  @apply bg-surface;
}

.lock {
  @apply flex-none text-ink-secondary;
}

.rule-text {
  @apply min-w-0 truncate ink-text-meta;
}

.grow {
  @apply flex-1;
}

.source {
  @apply flex-none ink-text-caption text-ink-secondary;
}

.x {
  @apply opacity-0 transition-opacity duration-quick ease-out;
}

.row:hover .x,
.x:focus-within {
  @apply opacity-100;
}

@media (hover: none) {
  .x {
    @apply opacity-100;
  }
}

@media (hover: hover) and (pointer: fine) {
  .row:not([data-gone="true"], [data-added="true"]):hover {
    @apply bg-line;
  }
}

.removed {
  @apply min-w-0 flex-1 truncate ink-text-caption text-ink-secondary;
}

.undo {
  @apply flex-none;
}
</style>
