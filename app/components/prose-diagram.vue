<script lang="ts" setup>
import type { DrawnDiagram } from "~~/shared/types/diagram";

const { diagram } = defineProps<{ diagram: DrawnDiagram }>();

const TOKENS = ".diagram{--page-bg:var(--sunken);--surface:var(--raised)}";

const host = useTemplateRef<HTMLElement>("host");

// The renderer's rules name bare svg and text, and its markers share ids, so they stay inside this root while the theme's tokens inherit through it.
watchEffect(() => {
  const el = host.value;
  if (!el) return;
  const root = el.shadowRoot ?? el.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${diagram.css}\n${TOKENS}</style>${diagram.html}`;
});
</script>

<template>
  <div ref="host" class="diagram-host" />
</template>

<style scoped>
.diagram-host {
  @apply min-w-0 px-3.5 py-2.5;
}
</style>
