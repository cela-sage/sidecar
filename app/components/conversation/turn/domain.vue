<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { DomainBoard } from "~~/shared/types/turn";
import type { BoardLead } from "~/components/conversation/turn/mark.vue";

const { board } = defineProps<{ board: DomainBoard }>();

const boards = $boards();
const tree = useOrgTree();
const { isFolded, toggle } = useBoardFold(() => board.slug);
watch(isFolded, async (folded) => {
  const wanted = boards.team;
  if (folded || !wanted) return;
  boards.team = undefined;
  await nextTick();
  document.querySelector(`[data-region="domain-board"] [data-team="${wanted}"]`)?.scrollIntoView({ block: "nearest" });
});

const nameOf = (key: string): string => {
  const row = Org.placeOf(tree.value, key)?.row;
  return row?.agent?.name ?? row?.name ?? key;
};
const leadOf = (key: string): BoardLead => ({ key, name: nameOf(key) });
</script>

<template>
  <ConversationTurnShell
    head="Domain board"
    :is-folded="isFolded"
    label="Domain board"
    :meta="Boards.domainMeta(board)"
    region="domain-board"
    @fold="toggle"
  >
    <template v-for="list in board.lists" :key="list.lead">
      <span class="lead mono-meta">{{ nameOf(list.lead) }}</span>
      <ConversationTurnTask
        v-for="task in list.tasks"
        :key="task.id"
        :is-running="false"
        :item="task"
        :lead="leadOf(list.lead)"
        :tasks="list.tasks"
      />
    </template>
    <p v-if="!board.lists.length" class="none">The Domain Lead has no list yet</p>
    <Tooltip v-for="team in board.teams" :key="team.slug" label="Opens this team's board">
      <button class="team plain-button focusable" :data-team="team.slug" type="button" @click="boards.show(team.slug)">
        <span class="name">{{ team.title }}</span>
        <span class="count">{{ Boards.teamLine(team) }}</span>
      </button>
    </Tooltip>
  </ConversationTurnShell>
</template>

<style scoped>
.lead {
  @apply pt-1 text-ink-tertiary normal-case;
}

.none {
  @apply m-0 py-1 ink-text-caption text-ink-secondary;
}

.team {
  @apply flex min-h-6 w-full min-w-0 items-center gap-2 rounded-sm border-0 bg-transparent px-1 text-left;
}

.lead + .team,
.none + .team {
  @apply mt-1;
}

@media (hover: hover) and (pointer: fine) {
  .team:hover {
    @apply bg-surface-raised;
  }
}

.name {
  @apply min-w-0 flex-1 truncate ink-text-caption font-medium text-ink;
}

.count {
  @apply flex-none ink-text-meta text-ink-secondary tabular-nums;
}
</style>
