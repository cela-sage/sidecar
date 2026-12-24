<script lang="ts" setup>
import { Button } from "@cela/design";
import type { BoardItem, TeamBoard } from "~~/shared/types/board";
import type { BoardLead } from "~/components/conversation/turn/mark.vue";
import type { OrgConversation } from "~/utils/org/seat";

const { board, isRunning } = defineProps<{ board: TeamBoard; isRunning: boolean }>();

const sc = useSidecar();
const turn = $turn();
const domainBoard = useDomainBoard();
const openDomain = (): void => {
  if (board.runBy) domainBoard.open({ domain: board.runBy, team: board.slug });
};
const tree = useOrgTree();

const rowOf = (key: string): OrgConversation | undefined => Org.placeOf(tree.value, key)?.row;
const ownerRows = (key?: string): OrgConversation[] => {
  const row = key ? rowOf(key) : undefined;
  return row ? [row] : [];
};
const nameOf = (key: string): string => {
  const row = rowOf(key);
  return row?.agent?.name ?? row?.name ?? key;
};
const title = computed(() => sc.catalogue.value.find((one) => one.slug === board.slug)?.title ?? "The team");
const runner = computed(() => {
  const row = domainBoard.leadOf(board.runBy);
  return row && nameOf(row.key);
});
const lead = computed((): BoardLead | undefined =>
  board.lead ? { key: board.lead, name: nameOf(board.lead) } : undefined,
);

const view = computed(() =>
  TurnBoard.teamOf(board, {
    me: sc.sessionKey.value ?? "",
    isWaiting: (key) => Org.isForYou(rowOf(key)?.mark),
    leadName: lead.value?.name ?? "The lead",
    nameOf,
  }),
);

const steps = computed((): BoardItem[] => turn.board);
const isMoving = computed(() => isRunning && !!view.value.mine);
</script>

<template>
  <ConversationTurnShell
    :head="title"
    :is-moving="isMoving"
    :is-quiet="view.isDone"
    :is-static="view.isEmpty"
    :label="`What ${title} is on`"
    :meta="board.lead ? Boards.doneOf(board.tasks) : ''"
    region="turn-team-board"
  >
    <template #action>
      <Button v-if="runner" size="sm" @click="openDomain">Open {{ runner }}'s plan</Button>
    </template>
    <template v-for="row in view.rows" :key="row.task.id">
      <ConversationTurnTask
        :is-running="isRunning"
        :is-waiting="row.isWaiting"
        :item="row.task"
        :lead="lead"
        :line="row.line"
        :note="row.note"
        :tasks="board.tasks"
      >
        <OrgFaces :rows="ownerRows(row.task.owner)" />
        <span v-if="row.task.owner && !row.line" class="owner">{{ nameOf(row.task.owner) }}</span>
      </ConversationTurnTask>
      <template v-if="row.isMine">
        <ConversationTurnTask v-for="one in steps" :key="one.id" class="step" :is-running="isRunning" :item="one" />
      </template>
    </template>
  </ConversationTurnShell>
</template>

<style scoped>
.step {
  @apply pl-5.5;
}

.owner {
  @apply flex-none ink-text-caption-strong text-ink;
}

.item[data-status="completed"] .owner {
  @apply text-ink-secondary;
}
</style>
