<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import type { BoardItem, TeamBoard } from "~~/shared/types/board";
import type { BoardLead } from "~/components/conversation/turn/mark.vue";
import type { OrgConversation } from "~/utils/org/seat";

const {
  board,
  isInChannel = false,
  isRunning,
} = defineProps<{ board: TeamBoard; isInChannel?: boolean; isRunning: boolean }>();

const sc = useSidecar();
const turn = $turn();
const domainBoard = useDomainBoard();
const openDomain = (): void => {
  if (board.runBy) domainBoard.open({ domain: board.runBy, team: board.slug });
};
const tree = useOrgTree();
const showsVerified = ref(false);
const channelFold = useBoardFold(() => board.slug);

const rowOf = (key: string): OrgConversation | undefined => Org.placeOf(tree.value, key)?.row;
const ownerRows = (key?: string): OrgConversation[] => {
  const row = key ? rowOf(key) : undefined;
  return row ? [row] : [];
};
const nameOf = (key: string): string => {
  const row = rowOf(key);
  return row?.agent?.name ?? row?.name ?? key;
};
const lead = computed((): BoardLead | undefined =>
  board.lead ? { key: board.lead, name: nameOf(board.lead) } : undefined,
);

const view = computed(() =>
  TurnBoard.teamOf(board, {
    me: isInChannel ? "" : (sc.sessionKey.value ?? ""),
    isWaiting: (key) => Org.isForYou(rowOf(key)?.mark),
    leadName: lead.value?.name ?? "The Accountable Lead",
  }),
);

const steps = computed((): BoardItem[] => (isInChannel ? [] : turn.board));
const step = computed(() => steps.value.find((one) => one.status === "in_progress"));
const head = computed(() => {
  if (!board.lead) return Boards.NO_LEAD;
  if (view.value.isEmpty) return "No tasks yet";
  if (view.value.isVerified) return `All ${board.tasks.length} verified`;
  return view.value.mine ? (step.value?.doing ?? step.value?.subject ?? view.value.mine.subject) : "Team board";
});
const isMoving = computed(() => isRunning && !!view.value.mine);
const isFolded = computed(() => {
  if (isInChannel) return channelFold.isFolded.value;
  return view.value.isVerified ? !showsVerified.value : turn.isFolded;
});

const fold = (): void => {
  if (isInChannel) channelFold.toggle();
  else if (view.value.isVerified) showsVerified.value = !showsVerified.value;
  else turn.fold();
};
</script>

<template>
  <ConversationTurnShell
    :head="head"
    :is-folded="isFolded"
    :is-moving="isMoving"
    :is-quiet="view.isVerified"
    :is-static="view.isEmpty"
    label="Team board"
    :meta="board.lead ? view.meta : ''"
    :meta-tip="view.countTip"
    region="turn-team-board"
    @fold="fold"
  >
    <template #action>
      <Tooltip v-if="domainBoard.leadOf(board.runBy)" label="Opens the board the Domain Lead runs it from">
        <Button size="sm" @click="openDomain">Domain board</Button>
      </Tooltip>
    </template>
    <template v-for="row in view.rows" :key="row.task.id">
      <ConversationTurnTask
        :is-running="isRunning"
        :is-waiting="row.isWaiting"
        :item="row.task"
        :lead="lead"
        :note="row.note"
        :tasks="board.tasks"
      >
        <OrgFaces :rows="ownerRows(row.task.owner)" />
        <span v-if="row.task.owner" class="owner">{{ nameOf(row.task.owner) }}</span>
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
