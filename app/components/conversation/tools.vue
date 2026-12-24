<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import { onClickOutside } from "@vueuse/core";
import type { ReactionItem } from "~/types/reaction";

const QUICK = ["👍", "❤️", "😂", "🔥", "👀"] as const;

const {
  canReact = false,
  canReply = false,
  reactions = [],
} = defineProps<{ canReact?: boolean; canReply?: boolean; reactions?: ReactionItem[] }>();
const emit = defineEmits<{ react: [emoji: string]; reply: [] }>();

const root = useTemplateRef<HTMLElement>("root");
const isReacting = ref(false);

const fold = (): void => {
  isReacting.value = false;
};

const unfold = async (): Promise<void> => {
  isReacting.value = true;
  await nextTick();
  root.value?.querySelector("button")?.focus();
};

const onEscape = (event: KeyboardEvent): void => {
  if (!isReacting.value) return;
  event.stopPropagation();
  fold();
};

const react = (emoji: string): void => {
  fold();
  emit("react", emoji);
};

onClickOutside(root, fold);
</script>

<!-- The emojis take the place of the other icons, so reacting needs no more room than the message already leaves. -->
<template>
  <span ref="root" class="tools" :data-reacting="isReacting" @keydown.esc="onEscape" @mouseleave="fold">
    <ReactionQuick v-if="isReacting" :emojis="QUICK" :reactions="reactions" @pick="react" />
    <template v-else>
      <Tooltip v-if="canReact" label="React">
        <IconButton icon="heart" label="React" size="sm" @click="unfold" />
      </Tooltip>
      <Tooltip v-if="canReply" label="Reply">
        <IconButton icon="textQuote" label="Reply" size="sm" @click="emit('reply')" />
      </Tooltip>
      <slot />
    </template>
  </span>
</template>

<style scoped>
.tools {
  @apply flex flex-wrap items-center gap-0.5;
}

.tools[data-reacting="true"] > * {
  animation: bubble-in var(--duration-quick) var(--ease-out) both;
}
</style>
