<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import type { GitBox } from "~~/shared/types/git/change";

const {
  state,
  tip,
  tone = "ink",
} = defineProps<{
  state: GitBox;
  tip: string;
  tone?: "ink" | "editor";
}>();

defineEmits<{ toggle: [] }>();
</script>

<template>
  <Tooltip :label="tip">
    <span
      class="box"
      role="checkbox"
      :aria-checked="state === 'mix' ? 'mixed' : state === 'on'"
      :aria-label="tip"
      :data-state="state"
      :data-tone="tone"
      @click.stop="$emit('toggle')"
    >
      <Icon v-if="state === 'on'" class="tick" name="check" :size="12" />
      <span v-else-if="state === 'mix'" class="dash" />
    </span>
  </Tooltip>
</template>

<style scoped>
.box {
  @apply inline-flex size-3.5 flex-none cursor-pointer items-center justify-center rounded-sm border border-line-strong text-canvas;
}

.box[data-state="on"],
.box[data-state="mix"] {
  @apply border-ink bg-invert;
}

.box[data-tone="editor"] {
  @apply border-ink-tertiary text-on-invert;
}

.box[data-tone="editor"][data-state="on"],
.box[data-tone="editor"][data-state="mix"] {
  @apply border-invert bg-invert;
}

.tick {
  @apply size-2.5;
}

.dash {
  @apply block h-0.5 w-1.75 rounded-full bg-current;
}
</style>
