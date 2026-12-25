<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import { onClickOutside } from "@vueuse/core";
import { Layer, useShortcuts } from "~/composables/chrome/shortcut";

const { title, toggle } = defineProps<{
  title: string;
  /** What opens and closes it, so a press there is not one outside. */
  toggle?: string;
}>();
const emit = defineEmits<{ close: [] }>();

const { draft } = $composer();
const panel = useTemplateRef<HTMLElement>("panel");

const close = (): void => {
  emit("close");
  draft.focus();
};

onClickOutside(panel, () => emit("close"), { ignore: toggle ? [toggle] : [] });
useShortcuts({}, { dismiss: close, layer: Layer.Surface });
</script>

<template>
  <section ref="panel" :aria-label="title" class="panel">
    <header class="head">
      <span class="title">{{ title }}</span>
      <slot name="acts" />
      <Tooltip class="shut" kbd="esc" label="Close">
        <IconButton icon="minus" label="Close" size="sm" @click="close" />
      </Tooltip>
    </header>
    <slot />
  </section>
</template>

<style scoped>
.panel {
  @apply flex max-h-[50vh] flex-col;
}

.head {
  @apply flex h-11 flex-none items-center gap-3 pr-1 pl-2;
}

.title {
  @apply ink-text-small-strong;
}

.shut {
  @apply ml-auto;
}
</style>
