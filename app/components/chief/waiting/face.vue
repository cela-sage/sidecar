<script lang="ts">
import { type Agent, AgentAvatar, Icon } from "@cela/design";
import { agentOf } from "~/components/channel/face.vue";
import type { StackCard } from "~/utils/notice/card/kind";

/** Who asks. A finished ticket is Chief of Staff's to bring, and nobody's face stands for a login. */
export const askerFace = ({ kind, speaker }: StackCard): Agent | undefined => {
  if (speaker) return agentOf(speaker);
  return kind === "signOff" ? faceOf({ name: ROLE_NAME.EA, role: "EA" }) : undefined;
};
</script>

<script lang="ts" setup>
const { card, size } = defineProps<{ card: StackCard; size: number }>();

const face = computed(() => askerFace(card));
</script>

<template>
  <AgentAvatar v-if="face" :size="size" v-bind="face" />
  <span v-else class="glyph" :style="{ width: `${size}px`, height: `${size}px` }">
    <Icon :name="card.kind === 'setup' ? 'terminal' : 'key'" :size="size / 2" />
  </span>
</template>

<style scoped>
.glyph {
  @apply grid flex-none place-items-center rounded-full bg-surface text-ink-secondary;
}
</style>
