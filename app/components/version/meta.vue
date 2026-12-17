<script lang="ts" setup>
import { Badge, StatePill } from "@cela/design";
import type { Turn } from "~/utils/conversation/turn/list";

const { turn, hasAgents = false } = defineProps<{ turn: Turn; hasAgents?: boolean }>();

const hasChurn = computed(() => turn.files.some((one) => !!one.churn));
</script>

<template>
  <span class="meta mono-meta">
    <StatePill v-if="turn.state === 'running'" state="working" />
    <StatePill v-else-if="turn.state === 'waiting'" state="needs" />
    <template v-if="turn.files.length">
      <template v-if="hasChurn">
        <span data-tone="add">+{{ turn.added }}</span>
        <span data-tone="remove">−{{ turn.removed }}</span>
      </template>
      <span>{{ hasChurn ? "· " : "" }}{{ plural(turn.files.length, "file") }}</span>
    </template>
    <span v-else-if="turn.state === 'done'">no changes</span>
    <template v-if="hasAgents">
      <Badge v-for="agent in turn.agents" :key="agent">{{ authorOf(agent) }}</Badge>
    </template>
  </span>
</template>

<style scoped>
.meta {
  @apply flex flex-wrap items-center gap-1.5 text-ink-tertiary normal-case;
}

[data-tone="add"] {
  @apply text-success;
}

[data-tone="remove"] {
  @apply text-danger;
}
</style>
