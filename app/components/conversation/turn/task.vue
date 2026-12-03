<script lang="ts" setup>
import type { BoardItem } from "~~/shared/types/turn";
import type { BoardLead } from "~/components/conversation/turn/mark.vue";

const {
  isRunning,
  isWaiting = false,
  item,
  lead,
  note,
  tasks,
} = defineProps<{
  isRunning: boolean;
  isWaiting?: boolean;
  item: BoardItem;
  lead?: BoardLead;
  note?: string;
  tasks?: BoardItem[];
}>();
</script>

<template>
  <div class="item" role="listitem" :data-status="item.status">
    <ConversationTurnMark :is-running="isRunning" :is-waiting="isWaiting" :item="item" :lead="lead" :tasks="tasks" />
    <span class="subject">{{ item.subject }}</span>
    <span v-if="note" class="note" :data-waiting="isWaiting">{{ note }}</span>
    <slot />
  </div>
</template>

<style scoped>
.item {
  @apply flex min-h-5.5 min-w-0 items-center gap-2;
}

.subject {
  @apply min-w-0 flex-1 overflow-hidden ink-text-caption leading-normal font-medium whitespace-nowrap text-ink-secondary;
  mask-image: linear-gradient(to right, black calc(100% - 16px), transparent);
}

.item[data-status="in_progress"] .subject {
  @apply ink-text-caption font-medium text-ink;
}

.item[data-status="completed"] .subject {
  @apply ink-text-caption text-ink-tertiary;
}

.note {
  @apply flex-none ink-text-meta text-ink-secondary;
}

.note[data-waiting="true"] {
  @apply text-danger;
}
</style>
