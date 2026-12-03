<script lang="ts" setup>
import { Layer, useShortcuts } from "@cela/design";
import { X } from "@lucide/vue";

const {
  isOpen = true,
  isShort = false,
  meta,
  title,
} = defineProps<{ isOpen?: boolean; isShort?: boolean; meta: string; title: string }>();

const emit = defineEmits<{ close: [] }>();

const isShown = ref(isOpen);
const isByKey = ref(false);

watch(
  () => isOpen,
  (value) => {
    isShown.value = value;
  },
);

const dismiss = (): void => {
  isByKey.value = true;
  isShown.value = false;
};

const left = (): void => {
  isByKey.value = false;
  emit("close");
};

useShortcuts({}, { dismiss, layer: Layer.Overlay, when: isShown });
</script>

<template>
  <Teleport to="body">
    <Transition appear name="sheet" :css="!isByKey" @after-leave="left">
      <div v-if="isShown" class="scrim" @click.self="isShown = false">
        <section class="screen" :aria-label="title" aria-modal="true" :data-short="isShort" role="dialog">
          <header class="top">
            <div class="head">
              <span class="title">{{ title }}</span>
              <span class="mono-meta">{{ meta }}</span>
              <span class="spacer" />
              <button
                class="close plain-button focusable"
                aria-label="Close"
                data-tip="Close · esc"
                type="button"
                @click="isShown = false"
              >
                <UiIcon :icon="X" size="sm" />
              </button>
            </div>
            <slot name="head" />
          </header>
          <slot />
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.scrim {
  @apply fixed inset-0 z-40 flex items-center justify-center bg-scrim;
}

.screen {
  @apply flex h-180 max-h-[calc(100%_-_--spacing(12))] w-160 max-w-[calc(100%_-_--spacing(8))] flex-col overflow-hidden rounded-xl border border-line bg-surface shadow-float;
}

.screen[data-short="true"] {
  @apply h-90;
}

.top {
  @apply flex flex-none flex-col gap-2.5 border-b border-line px-4 pt-3.5 pb-3;
}

.head {
  @apply flex items-center gap-2;
}

.title {
  @apply ink-text-body-lg font-medium tracking-tight;
}

.spacer {
  @apply flex-1;
}

.close {
  @apply inline-flex size-7 flex-none items-center justify-center rounded-md border-0 bg-transparent text-ink-secondary;
}

.close:hover {
  @apply bg-surface-raised text-ink;
}

.sheet-enter-active {
  transition: opacity var(--duration-base) var(--ease-out);
}

.sheet-enter-active .screen {
  transition: transform var(--duration-base) var(--ease-out);
}

.sheet-leave-active {
  transition: opacity var(--duration-quick) var(--ease-out);
}

.sheet-leave-active .screen {
  transition: transform var(--duration-quick) var(--ease-out);
}

.sheet-enter-from,
.sheet-leave-to {
  @apply opacity-0;
}

.sheet-enter-from .screen,
.sheet-leave-to .screen {
  @apply scale-96;
}
</style>
