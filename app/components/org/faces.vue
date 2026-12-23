<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { OrgConversation } from "~/utils/org/seat";

const { max = 4, rows } = defineProps<{ max?: number; rows: OrgConversation[] }>();

const nav = $nav();
const tree = useOrgTree();

const faced = computed(() => rows.filter((row) => row.agent));
const shown = computed(() => faced.value.slice(0, max));
const more = computed(() => faced.value.length - shown.value.length);
const moreTip = computed(() =>
  faced.value
    .slice(max)
    .map((row) => row.agent?.name)
    .join(", "),
);

const open = (row: OrgConversation): void => nav.go({ kind: "conversation", key: row.key });
</script>

<template>
  <span class="faces">
    <template v-for="row in shown" :key="row.key">
      <button
        v-if="row.agent"
        class="face plain-button focusable"
        type="button"
        :data-conversation="row.key"
        :aria-label="`Open ${row.agent.name}'s conversation`"
        @click.stop="open(row)"
      >
        <OrgPeekCard :card="Org.cardOf(tree, row.key)" :icon="row.agent.icon" side="right" @open="open(row)">
          <OrgAgentIcon
            :icon="row.agent.icon"
            :name="row.agent.name"
            :presence="Org.presenceOf(row)"
            :role="row.role"
            :size="16"
            :state="Org.faceStateOf(row.mark)"
          />
        </OrgPeekCard>
      </button>
    </template>
    <Tooltip v-if="more" :label="moreTip">
      <span class="more">+{{ more }}</span>
    </Tooltip>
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
  @apply ink-text-meta-strong text-ink-secondary;
}
</style>
