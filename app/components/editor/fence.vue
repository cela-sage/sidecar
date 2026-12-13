<script lang="ts" setup>
import { IconButton, Menu, Tooltip, type MenuEntry } from "@cela/design";
import { NodeViewContent, NodeViewWrapper, nodeViewProps } from "@tiptap/vue-3";
import { useDebounceFn } from "@vueuse/core";
import type { DrawnDiagram } from "~~/shared/types/diagram";
import { InkRegistry } from "~~/shared/utils/markdown";

const props = defineProps(nodeViewProps);

const DRAW_MS = 400;

const MORE: MenuEntry[] = [{ danger: true, id: "delete", label: "Delete" }];

const copy = useCopy();
const diagram = shallowRef<DrawnDiagram>();
const isShown = ref(false);

const language = computed(() => String(props.node.attrs.language ?? ""));
const text = computed(() => props.node.textContent);
const visual = computed(() => (VisualFrame.isKind(language.value) ? language.value : undefined));
const isDrawn = computed(() => language.value === "mermaid" || !!visual.value);
const name = computed(() => InkRegistry.of(language.value)?.slash?.label ?? language.value);
const isOpen = computed(() => !isDrawn.value || isShown.value || !text.value.trim());

const isCaretIn = (): boolean => {
  const at = props.getPos();
  const { from, to } = props.editor.state.selection;
  return typeof at === "number" && from > at && to < at + props.node.nodeSize;
};

// A drawing opens with its source hidden, and the caret reaching the source by any key shows it.
const follow = (): void => {
  if (isCaretIn()) isShown.value = true;
};

// The bar keeps its mousedown from the editor, which would otherwise put the caret in the source and show it again.
const hide = (): void => {
  isShown.value = false;
  if (isCaretIn()) props.editor.commands.blur();
};

const edit = (): void => {
  const at = props.getPos();
  if (!props.editor.isEditable || typeof at !== "number") return;
  isShown.value = true;
  props.editor.commands.focus(at + props.node.nodeSize - 1);
};

const act = (id: string): void => {
  if (id === "delete") props.deleteNode();
};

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

onMounted(() => props.editor.on("selectionUpdate", follow));

onBeforeUnmount(() => props.editor.off("selectionUpdate", follow));
</script>

<template>
  <NodeViewWrapper class="fence" :data-drawn="isDrawn" :data-open="isOpen">
    <div v-if="isDrawn" class="bar" contenteditable="false" @mousedown.prevent.stop>
      <span class="name">{{ name }}</span>
      <Tooltip :label="isShown ? 'Hide the source' : 'Show the source'">
        <IconButton
          icon="eye"
          :label="isShown ? 'Hide the source' : 'Show the source'"
          :pressed="isShown"
          size="sm"
          @click="isShown ? hide() : (isShown = true)"
        />
      </Tooltip>
      <Tooltip label="Copy the source">
        <IconButton icon="copy" label="Copy the source" size="sm" @click="copy(text, 'Copied the source')" />
      </Tooltip>
      <Menu align="end" aria-label="More for this block" :items="MORE" size="sm" variant="ghost" @select="act" />
    </div>
    <pre v-show="isOpen" class="source" spellcheck="false"><NodeViewContent as="code" /></pre>
    <div v-if="diagram || visual" class="drawn" contenteditable="false" @click="edit">
      <ProseDiagram v-if="diagram" :can-preview="false" :diagram="diagram" />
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

/* A drawing sits in one box with its bar, as InkDocBlocks draws it, and its source opens between the two. */
.fence[data-drawn="true"] {
  @apply gap-0 overflow-hidden rounded-lg border border-line bg-surface;
}

.bar {
  @apply flex h-8.5 items-center gap-0.5 border-b border-line pr-1.5 pl-3;
}

.name {
  @apply flex-1 ink-text-meta text-ink-tertiary;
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
