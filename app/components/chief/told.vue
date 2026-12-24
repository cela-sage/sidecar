<script lang="ts" setup>
import { AgentAvatar, Button, Icon } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
import type { Told } from "~/stores/notice/round";

const { told } = defineProps<{ told: Told }>();

const round = $round();
const face = computed(() => told.card.speaker && agentOf(told.card.speaker));
</script>

<template>
  <p class="told">
    <AgentAvatar v-if="face" :size="20" v-bind="face" />
    <span class="line">{{ told.line }}</span>
    <Icon v-if="!told.isLate" class="check" name="check" :size="14" />
    <Button v-if="told.send" class="undo" size="sm" variant="ghost" @click="round.undo">Undo</Button>
  </p>
</template>

<style scoped>
.told {
  @apply m-0 flex h-9 min-w-0 items-center gap-2 px-1.5 ink-text-small text-ink-secondary;
  animation: bubble-in var(--duration-slow) var(--ease-out) both;
}

.line {
  @apply truncate;
}

.check {
  @apply flex-none;
}

.undo {
  @apply flex-none;
}
</style>
