<script lang="ts" setup>
import type { Side } from "@cela/design";
import type { AgentCardInfo } from "~/utils/agent-icons";

type Place = "below" | "left" | "right";

const SIDES: Record<Place, Side> = { below: "bottom", left: "left", right: "right" };

const {
  card,
  icon,
  isHome = false,
  side = "below",
} = defineProps<{ card?: AgentCardInfo; icon?: number; isHome?: boolean; side?: Place }>();
const emit = defineEmits<{ open: [] }>();

const menu = $conversationMenu();
const isOpen = ref(false);
const shown = computed(() => (card && typeof icon === "number" ? { card, icon } : undefined));

watch(isOpen, (now) => {
  const key = isHome ? undefined : card?.key;
  if (!key) return;
  if (now) menu.peeking = key;
  else if (menu.peeking === key) menu.peeking = undefined;
});

const open = (): void => {
  isOpen.value = false;
  emit("open");
};
</script>

<template>
  <Popover v-if="shown" v-model:open="isOpen" align="start" hover :placement="SIDES[side]" width="w-72">
    <template #trigger>
      <span class="card-peek"><slot /></span>
    </template>
    <OrgAgentCard :card="shown.card" :icon="shown.icon" @open="open" />
  </Popover>
  <span v-else class="card-peek"><slot /></span>
</template>

<style scoped>
.card-peek {
  @apply inline-flex min-w-0 items-center;
}
</style>
