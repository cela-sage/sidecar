<script lang="ts" setup>
import type { OrgConversation } from "~/utils/org";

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
      <button
        class="seat plain-button focusable"
        type="button"
        :aria-label="`Open ${row.agent?.name ?? row.name}'s conversation`"
        @click="open(row)"
      >
        <OrgCardPeek :card="Org.cardOf(tree, row.key)" :icon="row.agent?.icon" @open="open(row)">
          <span class="who">
            <OrgAgentIcon
              v-if="row.agent"
              :icon="row.agent.icon"
              :name="row.agent.name"
              :presence="Org.presenceOf(row)"
              :role="row.role"
              :size="16"
            />
            <span class="name">{{ row.agent?.name ?? row.name }}</span>
            <OrgRoleTag :role="row.role" />
          </span>
        </OrgCardPeek>
      </button>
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
  @apply inline-flex min-w-0 items-center rounded-md border-0 bg-transparent p-0 text-left text-ink;
}

.who {
  @apply flex min-w-0 items-center gap-1.75;
}

.name {
  @apply min-w-0 truncate ink-text-caption font-medium;
}

.nobody {
  @apply ink-text-caption text-ink-secondary;
}
</style>
