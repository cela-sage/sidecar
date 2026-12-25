<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";

const { conversation } = defineProps<{ conversation: string }>();

const { list } = $board();
const { busy, presence, turn } = $conversation();
const tree = useOrgTree();
const isOpen = ref(false);

const isRunning = computed(() => !presence.isOffline && !!busy.keys[conversation]?.doing);
const domains = computed(() => Org.domainsOf(tree.value, conversation).flatMap((slug) => list.domains[slug] ?? []));
// A lead's own steps are its domain's list, which the domain shows whole.
const isListed = computed(() => domains.value.some((one) => one.lists.some(({ lead }) => lead === conversation)));
const hasSteps = computed(() => !turn.team && !isListed.value && TurnBoard.isLive(turn.board));
const hasPlan = computed(() => !!turn.team || hasSteps.value || domains.value.length > 0);

// A press elsewhere asks for one domain's board, which opens here once its lead's chat is the one in view.
watch(
  () => domains.value.some((one) => one.slug === list.asked),
  (isAsked) => {
    if (!isAsked) return;
    list.asked = undefined;
    isOpen.value = true;
  },
  { immediate: true },
);
</script>

<template>
  <Popover v-if="hasPlan" v-model:open="isOpen" align="end" label="The plan" placement="bottom" width="w-100">
    <template #trigger>
      <Tooltip label="The plan">
        <IconButton icon="listChecks" label="The plan" />
      </Tooltip>
    </template>
    <div class="plan">
      <ConversationTurnTeam v-if="turn.team" :board="turn.team" :is-running="isRunning" />
      <ConversationTurnBoard v-else-if="hasSteps" :is-running="isRunning" />
      <ConversationTurnDomain v-for="one in domains" :key="one.slug" :board="one" />
    </div>
  </Popover>
</template>

<style scoped>
.plan {
  @apply flex max-h-[70vh] flex-col gap-1.5 overflow-y-auto p-1.5;
}

.plan > :deep(.board) {
  @apply flex-none rounded-none border-0 bg-transparent;
}

/* The panel keeps its button in the corner, so the first line stops before it. */
.plan > :deep(.board:first-child > .line) {
  margin-inline-end: var(--ink-seat-room);
}
</style>
