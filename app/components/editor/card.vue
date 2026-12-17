<script lang="ts" setup>
import { NodeViewContent, NodeViewWrapper, nodeViewProps } from "@tiptap/vue-3";
import { useSourceView } from "~/composables/editor/source";
import { InkRegistry } from "~~/shared/utils/markdown";

const props = defineProps(nodeViewProps);

const { edit, hide, isShown } = useSourceView(props);

const kind = computed(() => String(props.node.attrs.kind));
const text = computed(() => props.node.textContent);
const name = computed(() => InkRegistry.of(kind.value)?.slash?.label ?? kind.value);
const isOpen = computed(() => isShown.value || !text.value.trim());
</script>

<template>
  <NodeViewWrapper class="card" :data-open="isOpen">
    <EditorBar
      :is-shown="isShown"
      :name="name"
      :text="text"
      @delete="deleteNode()"
      @hide="hide()"
      @show="isShown = true"
    />
    <pre v-show="isOpen" class="source" spellcheck="false"><NodeViewContent as="code" /></pre>
    <!-- A card holds links of its own that a click follows, so it opens its source on a double click. -->
    <div class="face" contenteditable="false" data-drawing @dblclick="edit">
      <!-- A node view mounts outside the page's Suspense, and the chat's renderer sets itself up asynchronously. -->
      <Suspense>
        <MarkdownMessage :value="text" />
      </Suspense>
    </div>
  </NodeViewWrapper>
</template>

<style scoped>
.card {
  @apply flex flex-col overflow-hidden rounded-lg border border-line bg-surface;
}

.card[data-open] .source {
  @apply m-0 rounded-none bg-transparent px-3.5 py-2.5;
}

.face {
  @apply p-4;
}

.card[data-open="true"] .face {
  @apply border-t border-line;
}

.face :deep(.prose > :last-child),
.face :deep(.prose > * > :last-child) {
  @apply mb-0;
}
</style>
