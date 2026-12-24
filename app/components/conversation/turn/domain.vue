<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { BoardItem, DomainBoard } from "~~/shared/types/board";
import type { BoardLead } from "~/components/conversation/turn/mark.vue";

const { board } = defineProps<{ board: DomainBoard }>();

const boards = $boards();
const nav = $nav();
const sc = useSidecar();
const tree = useOrgTree();
const title = computed(() => sc.catalogue.value.find((one) => one.slug === board.slug)?.title ?? "The plan");
onMounted(() => {
  const wanted = boards.team;
  if (!wanted) return;
  boards.team = undefined;
  document.querySelector(`[data-region="domain-board"] [data-team="${wanted}"]`)?.scrollIntoView({ block: "nearest" });
});

const nameOf = (key: string): string => {
  const row = Org.placeOf(tree.value, key)?.row;
  return row?.agent?.name ?? row?.name ?? key;
};
const leadOf = (key: string): BoardLead => ({ key, name: nameOf(key) });
const lineOf = (task: BoardItem, lead: string): string | undefined =>
  task.status === "in_progress" ? Boards.sentenceOf(task, nameOf(task.owner ?? lead)) : undefined;
</script>

<template>
  <ConversationTurnShell
    :head="title"
    :label="`What ${title} is on`"
    :meta="Boards.domainLine(board)"
    region="domain-board"
  >
    <template v-for="list in board.lists" :key="list.lead">
      <span v-if="board.lists.length > 1" class="lead">{{ nameOf(list.lead) }}</span>
      <ConversationTurnTask
        v-for="task in list.tasks"
        :key="task.id"
        :is-running="false"
        :item="task"
        :lead="leadOf(list.lead)"
        :line="lineOf(task, list.lead)"
        :tasks="list.tasks"
      />
    </template>
    <Tooltip v-for="team in board.teams" :key="team.slug" :label="`Open # ${team.title}`">
      <button
        class="team plain-button focusable"
        :data-team="team.slug"
        type="button"
        @click="nav.go({ kind: 'channel', slug: team.slug })"
      >
        <span class="name">{{ team.title }}</span>
        <span class="count">{{ Boards.teamLine(team) }}</span>
      </button>
    </Tooltip>
  </ConversationTurnShell>
</template>

<style scoped>
.lead {
  @apply pt-1 ink-text-caption text-ink-tertiary;
}

.team {
  @apply flex min-h-6 w-full min-w-0 items-center gap-2 rounded-sm border-0 bg-transparent px-1 text-left;
}

.item + .team {
  @apply mt-1;
}

@media (hover: hover) and (pointer: fine) {
  .team:hover {
    @apply bg-surface-raised;
  }
}

.name {
  @apply min-w-0 flex-1 truncate ink-text-caption-strong text-ink;
}

.count {
  @apply flex-none ink-text-caption text-ink-secondary tabular-nums;
}
</style>
