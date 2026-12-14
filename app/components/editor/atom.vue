<script lang="ts" setup>
import { NodeViewWrapper, nodeViewProps } from "@tiptap/vue-3";
import type { ElementNodeAttributes, Node as TreeNode } from "comark";
import MarkdownInlineState from "~/components/markdown/inline/state.vue";
import MarkdownTag from "~/components/markdown/tag.vue";
import { MarkdownTree } from "~~/shared/utils/markdown";
import { PressCards } from "~~/shared/utils/press";

const props = defineProps(nodeViewProps);

const parse = MarkdownTree.parser({ surface: "documents" });

const drawn = shallowRef<ElementNodeAttributes>();

const name = computed(() => props.node.type.name);
const source = computed(() => `:${name.value}{${String(props.node.attrs.props)}}`);
const component = computed(() => (name.value === "tag" ? MarkdownTag : MarkdownInlineState));

const attrsOf = (nodes: TreeNode[]): ElementNodeAttributes | undefined => {
  for (const node of nodes) {
    if (!PressCards.isElement(node)) continue;
    const [tag, attrs, ...children] = node;
    const found = tag === name.value ? attrs : attrsOf(children);
    if (found) return found;
  }
  return undefined;
};

// The registry's own check reads the props, so a wrong one draws as the text it was written as, the way the chat draws it.
watch(
  source,
  async (text) => {
    const tree = await parse(text);
    if (text === source.value) drawn.value = attrsOf(MarkdownTree.check(tree.nodes));
  },
  { immediate: true },
);

const open = (): void => {
  const at = props.getPos();
  if (!props.editor.isEditable || typeof at !== "number") return;
  props.editor
    .chain()
    .focus()
    .insertContentAt({ from: at, to: at + props.node.nodeSize }, { type: "text", text: source.value.slice(0, -1) })
    .run();
};
</script>

<template>
  <NodeViewWrapper as="span" class="atom" @dblclick="open">
    <component :is="component" v-if="drawn" v-bind="drawn" />
    <span v-else>{{ source }}</span>
  </NodeViewWrapper>
</template>
