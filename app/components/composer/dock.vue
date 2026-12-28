<script lang="ts" setup>
import { Composer, Tooltip } from "@cela/design";

defineOptions({ inheritAttrs: false });

const { leaves } = defineProps<{
  leaves?: string;
}>();
const emit = defineEmits<{ leave: [] }>();

const shelf = useTemplateRef<HTMLElement>("shelf");
</script>

<template>
  <div class="dock" data-region="composer-dock">
    <Composer v-bind="$attrs" data-space-hold>
      <template #tray>
        <slot name="tray" />
        <div ref="shelf" class="shelf" />
      </template>
      <template #start><slot name="start" /></template>
      <template #input><slot name="input" :shelf="shelf ?? undefined" /></template>
      <template #end>
        <slot name="plus" :shelf="shelf ?? undefined" />
        <Tooltip v-if="leaves" kbd="esc" :label="leaves">
          <button class="key plain-button focusable" :aria-label="leaves" type="button" @click="emit('leave')">
            <kbd class="ink-kbd">esc</kbd>
          </button>
        </Tooltip>
      </template>
    </Composer>
    <div class="foot">
      <span class="lead"><slot name="lead" :shelf="shelf ?? undefined" /></span>
      <slot name="foot" :shelf="shelf ?? undefined" />
    </div>
  </div>
</template>

<style scoped>
.dock {
  @apply relative mx-auto box-border w-full max-w-220 flex-none px-4 [--control-md:--spacing(9)];
}

.dock {
  --chat-ground: var(--surface-raised);
}

.dock::before {
  @apply pointer-events-none absolute inset-x-0 bottom-full h-4 content-[""];
  background: linear-gradient(transparent, var(--surface));
}

.dock :deep(.ink-composer) {
  @apply relative max-w-none shadow-none;
}

.dock :deep(.ink-composer__start) {
  @apply size-9;
}

.dock :deep(.composer-input) {
  @apply flex-1 py-1.5;
}

.foot {
  @apply flex h-9 items-center gap-1 px-3;
}

.lead {
  @apply mr-auto flex min-w-0 items-center gap-0.5;
}

.shelf:not(:empty) {
  @apply pb-1.5 [--ink-fill:var(--surface)];
}

.key {
  @apply grid h-9 w-12 flex-none place-items-center rounded-full border-0 bg-surface p-0 text-ink transition-colors duration-quick ease-out;
}

.key:hover {
  @apply bg-line;
}
</style>
