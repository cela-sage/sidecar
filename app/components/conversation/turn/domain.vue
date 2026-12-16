<script lang="ts" setup>
import { TeamRow, Tooltip, type Agent } from "@cela/design";
import type { DomainBoard, DomainTeam } from "~~/shared/types/turn";
import type { BoardLead } from "~/components/conversation/turn/mark.vue";

const { board } = defineProps<{ board: DomainBoard }>();

const boards = $boards();
const tree = useOrgTree();
const sc = useSidecar();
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

// A team's row shows its lead's face, and a second line only when it has no Accountable Lead to run it.
const teamLeadOf = ({ slug }: DomainTeam): Agent | undefined => {
  const seat = Tasks.railOf(sc.sessions.value, slug).find((one) => one.seat?.role === "AL");
  return seat ? faceOf({ name: seat.agent?.name ?? seat.name ?? seat.key, role: "AL" }) : undefined;
};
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
      <TeamRow
        class="team"
        :data-team="team.slug"
        :lead="teamLeadOf(team)"
        :name="team.title"
        :note="team.hasLead ? undefined : Boards.teamLine(team)"
        @open="boards.show(team.slug)"
      />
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

.lead + .team,
.none + .team {
  @apply mt-1;
}
</style>
