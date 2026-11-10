<script lang="ts" setup>
import type { AgentCardInfo } from "~/utils/agent-icons";
import type { OrgConversation } from "~/utils/org";

const { isLeads = false, max = 4, rows } = defineProps<{ isLeads?: boolean; max?: number; rows: OrgConversation[] }>();

const nav = $nav();

const faced = computed(() => rows.filter((row) => row.agent));
const shown = computed(() => faced.value.slice(0, max));
const more = computed(() => faced.value.length - shown.value.length);
const moreTip = computed(() =>
  faced.value
    .slice(max)
    .map((row) => row.agent?.name)
    .join(", "),
);

const tipOf = (row: OrgConversation): string => `${row.agent?.name} · ${Org.presenceOf(row.mark)}`;

const cardOf = (row: OrgConversation): AgentCardInfo => ({
  name: row.agent?.name ?? row.name,
  work: row.work ?? row.name,
  mark: row.mark,
  ...(row.role ? { role: row.role } : {}),
});

const open = (row: OrgConversation): void => nav.go({ kind: "conversation", key: row.key });
</script>

<template>
  <span class="faces">
    <template v-for="row in shown" :key="row.key">
      <button
        v-if="isLeads && row.agent"
        class="face plain-button focusable"
        type="button"
        :aria-label="`Open ${row.agent.name}'s conversation`"
        @click.stop="open(row)"
      >
        <OrgAgentIcon
          :card="cardOf(row)"
          :icon="row.agent.icon"
          :presence="Org.presenceOf(row.mark)"
          side="right"
          :size="16"
          @open="open(row)"
        />
      </button>
      <span v-else-if="row.agent" class="face" :data-tip="tipOf(row)">
        <OrgAgentIcon :icon="row.agent.icon" :presence="Org.presenceOf(row.mark)" :size="16" />
      </span>
    </template>
    <span v-if="more" class="more" :data-tip="moreTip">+{{ more }}</span>
  </span>
</template>

<style scoped>
.faces {
  @apply inline-flex flex-none items-center gap-0.75;
}

.face {
  @apply inline-flex flex-none rounded-md border-0 bg-transparent p-0;
}

.more {
  @apply typo-mono-micro font-medium text-muted;
}
</style>
