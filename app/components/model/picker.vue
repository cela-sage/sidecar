<script lang="ts" setup>
import { Chip, Tooltip } from "@cela/design";

const {
  current,
  effort,
  hasHistory = false,
  isWaiting = false,
  note,
  offline,
  scope,
  tip,
} = defineProps<{
  current?: string;
  effort?: string;
  hasHistory?: boolean;
  isWaiting?: boolean;
  note?: string;
  offline?: string;
  scope: string;
  tip: string;
}>();

const emit = defineEmits<{ level: [level: string]; pick: [id: string] }>();

const models = $models();
const popover = useTemplateRef<{ close: () => void; open: () => void }>("popover");

const name = computed(() => {
  const model = current ? models.nameOf(current) : "Model";
  const suffix = note ?? (effort ? SessionModels.levelOn(effort, current)?.name : undefined);
  return suffix ? `${model} · ${suffix}` : model;
});

const close = (): void => popover.value?.close();

const pick = (id: string): void => {
  close();
  emit("pick", id);
};

const pickLevel = (level: string): void => {
  close();
  emit("level", level);
};
</script>

<template>
  <Popover ref="popover" placement="top" width="w-74">
    <template #trigger="{ open }">
      <Tooltip :label="tip">
        <Chip :aria-expanded="open" aria-haspopup="menu" caret :data-waiting="isWaiting" :value="name" />
      </Tooltip>
    </template>
    <ConversationOffline v-if="offline" :reason="offline" />
    <ModelMenu
      v-else
      :current="current"
      :effort="effort"
      :has-history="hasHistory"
      :scope="scope"
      @done="close"
      @level="pickLevel"
      @pick="pick"
    />
  </Popover>
</template>

<style scoped>
.ink-chip[data-waiting="true"] :deep(.ink-chip__value) {
  @apply text-ink-secondary;
}
</style>
