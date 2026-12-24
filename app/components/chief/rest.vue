<script lang="ts" setup>
import { AgentAvatar, Tooltip } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
import type { StackCard } from "~/utils/notice/cards";

const FACES = 3;

const { cards } = defineProps<{ cards: StackCard[] }>();
const emit = defineEmits<{ next: [] }>();

const speakers = computed(() => [
  ...new Map(cards.flatMap(({ speaker }) => (speaker ? [[speaker.key, speaker] as const] : []))).values(),
]);
</script>

<template>
  <Tooltip label="Skip to the next one">
    <button class="rest plain-button focusable" type="button" @click="emit('next')">
      <span v-if="speakers.length" class="faces">
        <AgentAvatar v-for="one in speakers.slice(0, FACES)" :key="one.key" :size="20" v-bind="agentOf(one)" />
      </span>
      {{ cards.length }} more after this
    </button>
  </Tooltip>
</template>

<style scoped>
.rest {
  @apply flex h-9 items-center gap-2 self-start rounded-full border-0 bg-transparent px-1.5 ink-text-small text-ink-secondary transition-colors duration-quick ease-out hover:text-ink;
}

.faces {
  @apply flex gap-0.5;
}
</style>
