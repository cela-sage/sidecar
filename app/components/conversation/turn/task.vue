<script lang="ts" setup>
import { ErrorLine } from "@cela/design";
import type { BoardItem } from "~~/shared/types/board";
import type { BoardLead } from "~/components/conversation/turn/mark.vue";

const {
  isRunning,
  isWaiting = false,
  item,
  lead,
  line,
  note,
  tasks,
} = defineProps<{
  isRunning: boolean;
  isWaiting?: boolean;
  item: BoardItem;
  lead?: BoardLead;
  /** Who is doing it now, in place of its subject. */
  line?: string;
  note?: string;
  tasks?: BoardItem[];
}>();

const failure = ref<string>();
</script>

<template>
  <div class="item" role="listitem" :data-status="item.status">
    <ConversationTurnMark
      :is-running="isRunning"
      :is-waiting="isWaiting"
      :item="item"
      :lead="lead"
      :tasks="tasks"
      @failed="failure = $event"
    />
    <span class="subject">{{ line ?? item.subject }}</span>
    <span v-if="note" class="note" :data-waiting="isWaiting">{{ note }}</span>
    <slot />
    <ErrorLine v-if="failure" class="failed" :text="failure" />
  </div>
</template>

<style scoped>
.item {
  @apply flex min-h-5.5 min-w-0 flex-wrap items-center gap-x-2;
}

.failed {
  @apply basis-full pb-1 pl-7;
}

.subject {
  @apply min-w-0 flex-1 truncate ink-text-caption-strong text-ink-secondary;
}

.item[data-status="in_progress"] .subject {
  @apply ink-text-caption-strong text-ink;
}

.item[data-status="completed"] .subject {
  @apply ink-text-caption text-ink-tertiary;
}

.note {
  @apply flex-none ink-text-caption text-ink-secondary;
}

.note[data-waiting="true"] {
  @apply text-danger;
}
</style>
