<script lang="ts" setup>
import { X } from "@lucide/vue";
import { useEventListener } from "@vueuse/core";
import type { DrawnDiagram } from "~~/shared/types/diagram";

const { diagram, isLarge = false } = defineProps<{ diagram: DrawnDiagram; isLarge?: boolean }>();

const TOKENS = ".diagram{--page-bg:var(--sunken);--surface:var(--raised)}";
const FIT = "svg{display:block;max-width:100%;height:auto}";

const host = useTemplateRef<HTMLElement>("host");
const isOpen = ref(false);

useEventListener(window, "keydown", (event: KeyboardEvent) => {
  if (event.key !== "Escape" || !isOpen.value) return;
  event.preventDefault();
  isOpen.value = false;
});

// The renderer's rules name bare svg and text, and its markers share ids, so they stay inside this root while the theme's tokens inherit through it.
watchEffect(() => {
  const el = host.value;
  if (!el) return;
  const root = el.shadowRoot ?? el.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${diagram.css}\n${TOKENS}${isLarge ? "" : FIT}</style>${diagram.html}`;
});
</script>

<template>
  <span v-if="isLarge" ref="host" class="diagram-host" />
  <template v-else>
    <button class="open plain-button focusable" data-tip="Open larger" type="button" @click="isOpen = true">
      <span ref="host" class="diagram-host" />
    </button>
    <Teleport to="body">
      <div v-if="isOpen" class="large" role="dialog" aria-label="Diagram" aria-modal="true" @click.self="isOpen = false">
        <UiIconButton aria-label="Close" class="close" data-tip="Close" :icon="X" size="sm" @click="isOpen = false" />
        <div class="large-body">
          <ProseDiagram is-large :diagram="diagram" />
        </div>
      </div>
    </Teleport>
  </template>
</template>

<style scoped>
.open {
  @apply block w-full min-w-0 cursor-zoom-in border-0 bg-transparent p-0 text-left;
}

.diagram-host {
  @apply block min-w-0 px-3.5 py-2.5;
}

.large {
  @apply fixed inset-0 z-60 flex items-center justify-center bg-fg/40 p-6;
}

.close {
  @apply absolute top-4 right-4;
}

.large-body {
  @apply max-h-full max-w-full overflow-auto rounded-xl border border-border bg-sunken;
}
</style>
