<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";

const { closeTip = "Close · esc", title = "" } = defineProps<{ closeTip?: string; title?: string }>();
const emit = defineEmits<{ close: [] }>();
</script>

<template>
  <section class="frame" :aria-label="title">
    <header class="top">
      <slot name="title">
        <h1 class="title">{{ title }}</h1>
      </slot>
      <span class="grow" />
      <slot name="steps" />
      <span class="grow" />
      <Tooltip :label="closeTip">
        <IconButton icon="x" label="Close" size="sm" @click="emit('close')" />
      </Tooltip>
    </header>
    <div class="body"><slot /></div>
    <footer v-if="$slots.foot" class="foot"><slot name="foot" /></footer>
  </section>
</template>

<style scoped>
.frame {
  @apply flex size-full flex-col bg-surface;
}

.top {
  @apply flex h-11 flex-none items-center gap-2.5 border-b border-b-line pr-2 pl-5;
}

.shell[data-drags="true"] .top {
  app-region: drag;
}

.shell[data-drags="true"] .top :deep(button) {
  app-region: no-drag;
}

.title {
  @apply m-0 flex-none ink-text-subheading font-medium tracking-tight;
}

.grow {
  @apply flex-1;
}

.body {
  @apply relative flex min-h-0 flex-1 flex-col;
}

.foot {
  @apply flex h-15 flex-none items-center gap-2.5 border-t border-t-line px-5;
}
</style>
