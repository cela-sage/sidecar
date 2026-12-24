<script lang="ts" setup>
import { Tooltip } from "@cela/design";
import type { DrawnDiagram } from "~~/shared/types/diagram";

const { diagram, look = "opens" } = defineProps<{
  diagram: DrawnDiagram;
  /** Fits its box and opens the preview, only fits it, or keeps its own size and scrolls. */
  look?: "fits" | "opens" | "scrolls";
}>();

const TOKENS = ".diagram{--page-bg:var(--diagram-bg,var(--canvas));--surface:var(--surface)}";
const FIT = "svg{display:block;max-width:100%;height:auto}";
const WIDE = ".diagram{overflow:visible}";

const overlay = $previewOverlay();
const byline = inject(ProseKeys.byline, undefined);
const host = useTemplateRef<HTMLElement>("host");

const preview = (): void => overlay.open({ byline: byline?.value, diagram, kind: "diagram", title: "Diagram" });

// The renderer's rules name bare svg and text, and its markers share ids, so they stay inside this root while the theme's tokens inherit through it.
watchEffect(() => {
  const el = host.value;
  if (!el) return;
  const root = el.shadowRoot ?? el.attachShadow({ mode: "open" });
  root.innerHTML = `<style>${diagram.css}\n${TOKENS}${look === "scrolls" ? WIDE : FIT}</style>${diagram.html}`;
});
</script>

<template>
  <MarkdownScroll v-if="look === 'scrolls'"><span ref="host" class="diagram-host" /></MarkdownScroll>
  <span v-else-if="look === 'fits'" ref="host" class="diagram-host" />
  <Tooltip v-else class="fill" label="Open the preview">
    <button class="open plain-button focusable" type="button" @click="preview">
      <span ref="host" class="diagram-host" />
    </button>
  </Tooltip>
</template>

<style scoped>
.fill {
  @apply flex w-full min-w-0;
}

.open {
  @apply block w-full min-w-0 cursor-zoom-in border-0 bg-transparent p-0 text-left;
}

.diagram-host {
  @apply block min-w-0;
}
</style>
