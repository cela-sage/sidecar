<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";

const { at } = defineProps<{ at: number }>();
const emit = defineEmits<{ press: [] }>();
const slots = defineSlots<{ default: () => unknown; lead?: () => unknown; opened?: () => unknown }>();

const isOpen = ref(false);

const press = (): void => {
  if (slots.opened) isOpen.value = !isOpen.value;
  else emit("press");
};
</script>

<template>
  <div class="event" :data-open="isOpen">
    <Tooltip class="whole-line" :label="When.stamp(at)">
      <button
        class="line plain-button focusable"
        type="button"
        :aria-expanded="slots.opened ? isOpen : undefined"
        @click="press"
      >
        <slot name="lead" />
        <span class="words"><slot /></span>
        <Icon class="arrow" :name="slots.opened ? 'chevronDown' : 'chevronRight'" :size="14" />
      </button>
    </Tooltip>
    <Transition name="ink-fold">
      <div v-if="isOpen" class="ink-fold opened">
        <div class="ink-fold__body">
          <div class="panel"><slot name="opened" /></div>
        </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
.event {
  @apply flex w-full min-w-0 flex-col items-center;
}

.opened {
  @apply w-full max-w-130;
}

.whole-line {
  @apply max-w-full min-w-0;
}

.line {
  @apply flex h-9 max-w-full min-w-0 items-center gap-2 rounded-full border-0 bg-transparent px-3 ink-text-small text-ink-secondary transition-colors duration-quick ease-out hover:bg-surface-raised hover:text-ink;
}

.words {
  @apply min-w-0 truncate;
}

.arrow {
  @apply flex-none text-ink-tertiary transition-transform duration-slow ease-out;
}

.event[data-open="true"] .arrow {
  @apply rotate-180;
}

.panel {
  @apply mt-1.5 flex min-w-0 flex-col gap-3 rounded-xl bg-surface-raised px-3.5 py-3 ink-text-small text-pretty text-ink-secondary [--ink-fill:var(--surface)];
}
</style>
