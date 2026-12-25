<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import { onClickOutside } from "@vueuse/core";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const {
  conversation,
  isReady = true,
  name,
  region,
  shelf,
  tip,
} = defineProps<{
  conversation: string;
  /** There is something picked to show. */
  isReady?: boolean;
  name: string;
  region: string;
  /** Where the list stands inside the prompt. */
  shelf?: HTMLElement;
  tip: string;
}>();

const isOpen = defineModel<boolean>("open", { default: false });

const sidecar = $sidecar();
const { draft } = $composer();
const host = useTemplateRef<HTMLElement>("host");

const isAsleep = computed(() => isOffline(sidecar.sessions, conversation));

const close = (): void => {
  isOpen.value = false;
  draft.focus();
};

onClickOutside(
  () => shelf,
  () => (isOpen.value = false),
  { ignore: [host] },
);
useShortcuts({}, { dismiss: close, layer: Layer.Overlay, when: isOpen });
</script>

<template>
  <span ref="host" class="host">
    <Tooltip
      v-if="isReady"
      :label="isAsleep ? `${name} is asleep, so this can't change` : tip"
      :open="isOpen ? false : undefined"
    >
      <button
        :aria-expanded="isOpen"
        class="prompt-pick plain-button focusable"
        :data-region="region"
        :disabled="isAsleep"
        type="button"
        @click="isOpen = !isOpen"
      >
        <span class="picked"><slot /></span>
        <slot name="note" />
        <Icon class="mark" name="chevronDown" :size="14" />
      </button>
    </Tooltip>
    <ComposerShelf :open="isOpen" :to="shelf"><slot name="list" :close="close" /></ComposerShelf>
  </span>
</template>

<style scoped>
.host {
  @apply flex min-w-0;
}

.picked {
  @apply min-w-0 truncate;
}

.mark {
  @apply -mr-0.5 flex-none text-ink-tertiary;
}
</style>
