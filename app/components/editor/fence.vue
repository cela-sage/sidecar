<script lang="ts" setup>
import { NodeViewContent, NodeViewWrapper, nodeViewProps } from "@tiptap/vue-3";
import { useDebounceFn } from "@vueuse/core";
import type { DrawnDiagram } from "~~/shared/types/diagram";

const props = defineProps(nodeViewProps);

const DRAW_MS = 400;

const diagram = shallowRef<DrawnDiagram>();

const language = computed(() => String(props.node.attrs.language ?? ""));
const text = computed(() => props.node.textContent);
const visual = computed(() => (VisualFrame.isKind(language.value) ? language.value : undefined));

const draw = useDebounceFn(async (source: string) => {
  const got = await $fetch<DrawnDiagram>("/api/diagram", { body: { text: source }, method: "POST" }).catch(
    () => undefined,
  );
  if (source === text.value) diagram.value = got;
}, DRAW_MS);

watch(
  [text, language],
  ([source, lang]) => {
    if (lang === "mermaid" && source.trim()) void draw(source);
    else diagram.value = undefined;
  },
  { immediate: true },
);
</script>

<template>
  <NodeViewWrapper class="fence">
    <pre><NodeViewContent as="code" /></pre>
    <div v-if="diagram || visual" class="drawn" contenteditable="false">
      <ProseDiagram v-if="diagram" :diagram="diagram" />
      <ProseVisual v-else-if="visual" :kind="visual" :text="text" />
    </div>
  </NodeViewWrapper>
</template>

<style scoped>
.fence {
  @apply flex flex-col gap-2;
}

.drawn {
  --diagram-bg: var(--surface-raised);
  @apply overflow-hidden rounded-xl border border-line bg-surface-raised px-3.5 py-2.5;
}
</style>
