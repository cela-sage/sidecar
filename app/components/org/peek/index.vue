<script lang="ts" setup>
import { Button } from "@cela/design";
import type { TeamBoard } from "~~/shared/types/board";
import type { OrgConversation } from "~/utils/org/seat";

const { board, name } = defineProps<{ board: TeamBoard; name: string }>();

const tree = useOrgTree();
const domainBoard = useDomainBoard();
const openDomain = (): void => {
  if (board.runBy) domainBoard.open({ domain: board.runBy, team: board.slug });
};

const verified = computed(() => board.tasks.filter(({ status }) => status === "completed").length);

const ownerRows = (key?: string): OrgConversation[] => {
  const row = key ? Org.placeOf(tree.value, key)?.row : undefined;
  return row ? [row] : [];
};
</script>

<template>
  <div class="peek-board">
    <div class="top">
      <span class="name">{{ name }}</span>
      <span v-if="board.tasks.length" class="count">{{ verified }} of {{ board.tasks.length }} verified</span>
    </div>
    <div v-if="!board.lead" class="no-lead">
      <span class="no-lead-text">{{ Boards.NO_LEAD }}</span>
      <Button v-if="domainBoard.leadOf(board.runBy)" size="sm" @click="openDomain">Domain board</Button>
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
  @apply flex flex-col gap-0.5 px-3 pt-2 pb-2.5 text-left;
}

.top {
  @apply flex h-6.5 items-center gap-2;
}

.name {
  @apply min-w-0 flex-1 truncate ink-text-caption-strong text-ink;
}

.count {
  @apply flex-none ink-text-meta text-ink-secondary;
}

.no-lead {
  @apply flex items-center gap-2 py-1;
}

.no-lead-text {
  @apply min-w-0 flex-1 ink-text-caption text-ink-secondary;
}

.task {
  @apply flex min-h-6 items-center gap-2;
}

.nobody {
  @apply box-border size-4 flex-none rounded-sm border border-dashed border-line-strong;
}

.subject {
  @apply min-w-0 flex-1 truncate ink-text-caption-strong text-ink-secondary;
}

.task[data-status="in_progress"] .subject {
  @apply ink-text-caption-strong text-ink;
}

.task[data-status="completed"] .subject {
  @apply ink-text-caption text-ink-tertiary;
}
</style>
