<script lang="ts" setup>
import { AgentAvatar, Bubble, Icon, Tooltip, type Agent } from "@cela/design";
import type { ComponentPublicInstance } from "vue";

const {
  agent,
  canOpen,
  color,
  isArriving = false,
  isLive = true,
  line,
  tip = "",
} = defineProps<{
  agent?: Agent;
  canOpen: boolean;
  color?: Agent.Color;
  isArriving?: boolean;
  isLive?: boolean;
  line: string;
  tip?: string;
}>();

const isOpen = defineModel<boolean>("open", { default: false });
const isShown = computed(() => isOpen.value && canOpen);

const bubble = useTemplateRef<ComponentPublicInstance>("bubble");
const button = useTemplateRef<HTMLElement>("button");
const part = useTemplateRef<HTMLElement>("part");
const { foldUp, side, unfold } = useUnfold({
  boxOf: () => bubble.value?.$el,
  lineOf: () => button.value ?? undefined,
  open: () => isShown.value,
  partOf: () => part.value ?? undefined,
});
</script>

<template>
  <Bubble
    ref="bubble"
    class="bubble"
    :arriving="isArriving"
    :color="color"
    :data-opens="side"
    side="theirs"
    :wide="isShown"
  >
    <Transition :css="false" @enter="unfold" @leave="foldUp">
      <div v-if="isShown" ref="part" class="part"><slot /></div>
    </Transition>
    <Tooltip :label="tip" :open="tip ? undefined : false">
      <button
        ref="button"
        class="line plain-button focusable"
        :aria-expanded="canOpen ? isOpen : undefined"
        :disabled="!canOpen"
        type="button"
        @click="isOpen = !isOpen"
      >
        <AgentAvatar v-if="agent" :size="24" v-bind="agent" />
        <span class="words" :class="{ 'ink-breathe': isLive }" role="status">{{ line }}</span>
        <Icon v-if="canOpen" class="chevron" name="chevronDown" />
      </button>
    </Tooltip>
  </Bubble>
</template>

<style scoped>
.bubble {
  @apply px-2 py-0;
}

.bubble[data-opens="above"] {
  @apply justify-end;
}

.part {
  @apply box-border flex-none px-1.5 pt-2.5;
}

.bubble[data-opens="below"] .part {
  @apply order-1 pt-1 pb-3;
}

.line {
  @apply flex h-10.5 max-w-full min-w-0 items-center gap-2.5 border-0 bg-transparent px-1.5 text-left text-inherit;
}

.words {
  @apply min-w-0 truncate text-ink-secondary;
}

.chevron {
  @apply flex-none text-ink-tertiary transition-transform duration-slow ease-out;
}

.line[aria-expanded="true"] .chevron {
  @apply rotate-180;
}
</style>
