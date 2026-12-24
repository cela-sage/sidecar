<script lang="ts" setup>
import { IconButton, Tooltip, type IconName } from "@cela/design";

const {
  back = "Close",
  detail,
  icon = "x",
  title,
} = defineProps<{ back?: string; detail?: string; icon?: IconName; title: string }>();
const emit = defineEmits<{ back: [] }>();
</script>

<template>
  <header class="head window-head">
    <slot name="lead" />
    <div class="words">
      <h2 class="title">{{ title }}</h2>
      <span v-if="detail" class="detail">{{ detail }}</span>
    </div>
    <slot name="end" />
    <Tooltip kbd="esc" :label="back">
      <IconButton :icon="icon" :label="back" @click="emit('back')" />
    </Tooltip>
  </header>
</template>

<style scoped>
.head {
  @apply flex h-16 flex-none items-center gap-3 border-b border-b-line pr-3 pl-4;
}

.words {
  @apply flex min-w-0 flex-1 flex-col;
}

.title {
  @apply m-0 truncate ink-text-subheading font-medium;
}

.detail {
  @apply truncate ink-text-small text-ink-tertiary;
}
</style>
