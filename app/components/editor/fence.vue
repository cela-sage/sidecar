<script lang="ts" setup>
import { NodeViewContent, NodeViewWrapper, nodeViewProps } from "@tiptap/vue-3";
import { useDebounceFn } from "@vueuse/core";
import { useSourceView } from "~/composables/editor/source";
import type { DrawnDiagram } from "~~/shared/types/diagram";
import { InkRegistry } from "~~/shared/utils/markdown";

const props = defineProps(nodeViewProps);

const DRAW_MS = 400;

const diagram = shallowRef<DrawnDiagram>();
const isDrawing = ref(false);
const overlay = $previewOverlay();
const { edit, hide, isShown } = useSourceView(props);

const language = computed(() => String(props.node.attrs.language ?? ""));
const text = computed(() => props.node.textContent);
const visual = computed(() => (VisualFrame.isKind(language.value) ? language.value : undefined));
const word = computed(() => language.value.split(/\s/, 1)[0] ?? "");
const diffFile = computed(() => (word.value === "diff" ? /(?:^|\s)file=(\S+)/.exec(language.value)?.[1] : undefined));
const isDrawn = computed(() => language.value === "mermaid" || !!visual.value || !!diffFile.value);
const name = computed(() =>
  language.value === "mermaid" ? "Diagram" : (InkRegistry.of(word.value)?.slash?.label ?? word.value),
);
const isOpen = computed(
  () =>
    !isDrawn.value ||
    isShown.value ||
    !text.value.trim() ||
    (language.value === "mermaid" && !diagram.value && !isDrawing.value),
);

const draw = async (source: string): Promise<void> => {
  const got = await Diagrams.of(source);
  if (source !== text.value) return;
  diagram.value = got;
  isDrawing.value = false;
};
const drawTyped = useDebounceFn(draw, DRAW_MS);

watch(
  [text, language],
  ([source, lang], [before]) => {
    if (lang !== "mermaid" || !source.trim()) {
      diagram.value = undefined;
      return;
    }
    isDrawing.value = !before;
    void (before ? drawTyped(source) : draw(source));
  },
  { immediate: true },
);
</script>

<template>
  <NodeViewWrapper class="fence" :data-drawn="isDrawn" :data-open="isOpen">
    <EditorBar
      v-if="isDrawn"
      :is-shown="isShown"
      :name="name"
      :text="text"
      :can-open="!!diagram"
      @delete="deleteNode()"
      @open="diagram && overlay.open({ diagram, kind: 'diagram', title: 'Diagram' })"
      @hide="hide()"
      @show="isShown = true"
    />
    <pre v-show="isOpen" class="source" spellcheck="false"><NodeViewContent as="code" /></pre>
    <DiagramDrawing v-if="isDrawing" contenteditable="false" />
    <div v-else-if="diagram || visual || diffFile" class="drawn" contenteditable="false" data-drawing @click="edit">
      <DiagramView v-if="diagram" :diagram="diagram" look="fits" />
      <MarkdownVisual v-else-if="visual" :kind="visual" :text="text" />
      <MarkdownCardDiff v-else-if="diffFile" :file="diffFile" :text="text" />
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

/* A drawing sits in one box with its bar, as InkDocBlocks draws it, and its source opens between the two. */
.fence[data-drawn="true"] {
  @apply gap-0 overflow-hidden rounded-lg border border-line bg-surface;
}

.fence[data-drawn="true"] .source {
  @apply m-0 rounded-none bg-transparent px-3.5 py-2.5;
}

.fence[data-drawn="true"] .drawn {
  --diagram-bg: var(--surface);
  @apply cursor-text rounded-none border-0 bg-surface p-4;
}

.fence[data-drawn="true"][data-open="true"] .drawn {
  @apply border-t border-line;
}
</style>
