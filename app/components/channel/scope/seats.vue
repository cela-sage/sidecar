<script lang="ts" setup>
import { Tag } from "@cela/design";
import type { OrgConversation } from "~/utils/org/seat";

const { slug } = defineProps<{ slug: string }>();

const nav = $nav();
const tree = useOrgTree();

const seats = computed(() => Org.seatsOf(tree.value, slug));

const open = (row: OrgConversation): void => nav.go({ kind: "conversation", key: row.key });
</script>

<template>
  <div class="seats" role="list" aria-label="Who sits here" data-region="scope-seats">
    <span v-if="!seats.length" class="nobody">Nobody sits here yet</span>
    <div v-for="row in seats" :key="row.key" class="row" role="listitem">
      <OrgPeekCard class="seat" :card="Org.cardOf(tree, row.key)" :icon="row.agent?.icon" @open="open(row)">
        <span class="who">
          <Tag
            :agent="row.agent ? faceOf({ name: row.agent.name, role: row.role }) : undefined"
            :aria-label="`Open ${row.agent?.name ?? row.name}'s conversation`"
            kind="agent"
            @click="open(row)"
            >{{ row.agent?.name ?? row.name }}</Tag
          >
          <OrgAgentRoleTag :role="row.role" />
        </span>
      </OrgPeekCard>
    </div>
  </div>
</template>

<style scoped>
.seats {
  @apply flex min-h-9 flex-none flex-wrap items-center gap-x-3 gap-y-1 border-b border-b-line px-3.5 py-1.5;
}

.row {
  @apply flex min-w-0;
}

.seat {
  @apply inline-flex min-w-0 items-center;
}

.who {
  @apply flex min-w-0 items-center gap-1.75;
}

.name {
  @apply min-w-0 truncate ink-text-caption-strong;
}

.nobody {
  @apply ink-text-caption text-ink-secondary;
}
</style>
