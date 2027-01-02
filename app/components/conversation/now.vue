<script lang="ts" setup>
import { AgentAvatar, Icon, Tooltip, type Agent } from "@cela/design";
import type { ComponentPublicInstance } from "vue";

const {
  agent,
  canOpen,
  color,
  isArriving = false,
  isLive = true,
  line,
  since = 0,
  tip = "",
} = defineProps<{
  agent?: Agent;
  canOpen: boolean;
  color?: Agent.Color;
  isArriving?: boolean;
  isLive?: boolean;
  line: string;
  since?: number;
  tip?: string;
}>();

const isOpen = defineModel<boolean>("open", { default: false });
const isShown = computed(() => isOpen.value && canOpen);

const now = useClock(() => !!since);
const elapsed = computed(() => since && When.elapsed(now.value - since));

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
  <ConversationBubble
    ref="bubble"
    class="bubble"
    :arriving="isArriving"
    :color="color"
    :data-opens="side"
    side="theirs"
    :wide="isShown"
  >
    <Transition :css="false" @enter="unfold" @leave="foldUp">
      <div v-if="isShown" ref="part" class="part" data-region="doing"><slot /></div>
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
        <span v-if="elapsed" class="time">{{ elapsed }}</span>
        <Icon v-if="canOpen" class="chevron" name="chevronDown" />
      </button>
    </Tooltip>
  </ConversationBubble>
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

.bubble[data-inside="true"] .line {
  @apply h-7 w-full px-0;
}

.bubble[data-inside="true"] .part {
  @apply px-0 pt-0 pb-2;
}

.words {
  @apply min-w-0 flex-1 truncate text-ink-secondary;
}

.time {
  @apply flex-none ink-text-caption tabular-nums;
  color: color-mix(in srgb, var(--ink) 72%, transparent);
}

.chevron {
  @apply flex-none text-ink-tertiary transition-transform duration-slow ease-out;
}

.line[aria-expanded="true"] .chevron {
  @apply rotate-180;
}
</style>
