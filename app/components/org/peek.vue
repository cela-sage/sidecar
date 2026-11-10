<script lang="ts" setup>
import type { TeamBoard } from "~~/shared/types/turn";
import type { OrgConversation } from "~/utils/org";

const { board, name } = defineProps<{ board: TeamBoard; name: string }>();

const tree = useOrgTree();
const boards = $boards();

const verified = computed(() => board.tasks.filter(({ status }) => status === "completed").length);

const ownerRows = (key?: string): OrgConversation[] => {
  const row = key ? Org.placeOf(tree.value, key)?.row : undefined;
  return row ? [row] : [];
};
</script>

<template>
  <div class="peek-board" role="dialog" :aria-label="`${name}, who is on what`">
    <div class="top">
      <span class="name">{{ name }}</span>
      <span v-if="board.tasks.length" class="count">{{ verified }} of {{ board.tasks.length }} verified</span>
    </div>
    <div v-if="!board.lead" class="no-lead">
      <span class="no-lead-text">{{ Boards.NO_LEAD }}</span>
      <UiButton v-if="board.runBy" size="xs" variant="outline" @click="boards.show(board.runBy)">Domain board</UiButton>
    </div>
    <div v-for="task in board.tasks" :key="task.id" class="task" :data-status="task.status">
      <OrgFaces v-if="ownerRows(task.owner).length" :rows="ownerRows(task.owner)" />
      <span v-else class="nobody" aria-hidden="true" />
      <span class="subject">{{ task.subject }}</span>
    </div>
  </div>
</template>

<style scoped>
.peek-board {
  @apply flex w-85 flex-col gap-0.5 rounded-xl border border-border bg-raised px-3 pt-2 pb-2.5 text-left shadow-lg;
}

.top {
  @apply flex h-6.5 items-center gap-2;
}

.name {
  @apply min-w-0 flex-1 truncate typo-caption font-bold text-fg;
}

.count {
  @apply flex-none typo-mono-micro text-muted;
}

.no-lead {
  @apply flex items-center gap-2 py-1;
}

.no-lead-text {
  @apply min-w-0 flex-1 typo-caption text-muted;
}

.task {
  @apply flex min-h-6 items-center gap-2;
}

.nobody {
  @apply box-border size-4 flex-none rounded-sm border border-dashed border-border-strong;
}

.subject {
  @apply min-w-0 flex-1 truncate typo-caption-medium text-muted;
}

.task[data-status="in_progress"] .subject {
  @apply typo-caption-strong text-fg;
}

.task[data-status="completed"] .subject {
  @apply typo-caption text-subtle;
}
</style>
