<script lang="ts" setup>
import { Button, Icon, IconButton, Tooltip } from "@cela/design";
import type { ReviewRow } from "~~/shared/types/review";

const {
  isAsked = false,
  isCurrent = false,
  path,
  row,
} = defineProps<{
  /** An undo of it waits for a second press. */
  isAsked?: boolean;
  isCurrent?: boolean;
  path: string;
  /** With none, the file stands undone and can be put back. */
  row?: ReviewRow;
}>();

const review = $review();

const isEditing = computed(() => review.isWorking && review.snapshot?.last === path);
const icon = computed(() => (row?.isNew ? "filePlus" : "file"));
</script>

<template>
  <li class="row" :data-asked="isAsked" :data-current="isCurrent" :data-undone="!row">
    <button class="file plain-button focusable" :disabled="!row" type="button" @click="review.open(path)">
      <Icon class="mark" :name="icon" :size="16" />
      <span class="name">{{ basename(path) }}</span>
      <span class="folder">{{ review.folderOf(path) }}</span>
      <ReviewChurn v-if="row" :added="row.added" :removed="row.removed" />
    </button>
    <template v-if="!row">
      <span class="says">Back to how it was</span>
      <Button :disabled="review.isActing || review.isWorking" size="sm" @click="review.putBack(path)">Put back</Button>
    </template>
    <span v-else-if="isEditing" class="says">
      <span class="pulse ink-breathe" aria-hidden="true" />
      Editing now
    </span>
    <template v-else-if="row.mixedWith">
      <span class="says">{{ Review.mixed(row.mixedWith) }}</span>
      <Button size="sm" @click="review.open(path)">Look</Button>
    </template>
    <span v-else-if="!review.isWorking && !isAsked" class="acts">
      <Tooltip label="Undo">
        <IconButton
          :disabled="review.isActing"
          icon="undo"
          :label="`Undo ${basename(path)}`"
          size="sm"
          @click="review.undo([path], 'list')"
        />
      </Tooltip>
      <Tooltip label="Keep">
        <IconButton
          :disabled="review.isActing"
          icon="check"
          :label="`Keep ${basename(path)}`"
          size="sm"
          @click="review.keep([path], 'list')"
        />
      </Tooltip>
    </span>
  </li>
</template>

<style scoped>
.row {
  @apply flex h-8 items-center gap-2 rounded-md pr-1 ink-text-small transition-colors duration-quick ease-out;
}

.row:hover,
.row:focus-within,
.row[data-asked="true"],
.row[data-current="true"] {
  @apply bg-line/60;
}

.file {
  @apply flex h-full min-w-0 flex-1 items-center gap-2 rounded-md border-0 bg-transparent px-2 text-left text-ink;
}

.file:disabled {
  @apply cursor-default;
}

.mark {
  @apply flex-none text-ink-tertiary;
}

.name {
  @apply flex-none truncate;
}

.folder {
  @apply min-w-0 truncate text-ink-tertiary;
}

.row[data-undone="true"] .name {
  @apply text-ink-tertiary line-through;
}

.says {
  @apply flex flex-none items-center gap-2 text-ink-secondary;
}

.says:last-child {
  @apply pr-2;
}

.pulse {
  @apply dot bg-(--who) [--dot-size:--spacing(1.75)];
}

.acts {
  @apply flex flex-none gap-0.5 opacity-0 transition-opacity duration-quick ease-out;
}

.row:hover .acts,
.row:focus-within .acts {
  @apply opacity-100;
}
</style>
