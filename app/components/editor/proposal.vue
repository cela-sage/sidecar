<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import { DOMSerializer, Fragment } from "@tiptap/pm/model";
import { NodeViewWrapper, nodeViewProps } from "@tiptap/vue-3";
import { EditorSource } from "~/utils/editor";
import type { ProposalOptions, ProposalSettle } from "~/utils/editor/proposal";

const props = defineProps(nodeViewProps);

const old = useTemplateRef<HTMLElement>("old");
const next = useTemplateRef<HTMLElement>("next");
const isSettling = ref(false);

// Each side is drawn by the editor's own schema, so the old and new text read like the blocks around them.
const draw = (into: HTMLElement | undefined, text: string): void => {
  const { markdown, schema } = props.editor;
  const opened = markdown && EditorSource.open(text, { markdown, schema });
  const nodes = opened?.blocks.map(({ node }) => node) ?? [];
  into?.replaceChildren(DOMSerializer.fromSchema(schema).serializeFragment(Fragment.from(nodes)));
};

watchEffect(() => {
  draw(old.value ?? undefined, String(props.node.attrs.old));
  draw(next.value ?? undefined, String(props.node.attrs.next));
});

const settle = async (action: ProposalSettle["action"]): Promise<void> => {
  const options: ProposalOptions = props.extension.options;
  if (!options.settle || isSettling.value) return;
  isSettling.value = true;
  await options.settle({ action, id: String(props.node.attrs.id) }).finally(() => {
    isSettling.value = false;
  });
};
</script>

<template>
  <NodeViewWrapper class="proposal" contenteditable="false" data-region="inline-panel" :data-selected="selected">
    <div ref="old" class="old" />
    <div ref="next" class="next" />
    <div class="settle">
      <Tooltip label="Keep the new text">
        <Button :disabled="isSettling" size="sm" variant="primary" @click="settle('accept')">Accept</Button>
      </Tooltip>
      <Tooltip kbd="esc" label="Restore the old text">
        <Button :disabled="isSettling" size="sm" variant="ghost" @click="settle('revert')">Revert</Button>
      </Tooltip>
    </div>
  </NodeViewWrapper>
</template>

<style scoped>
.proposal {
  @apply flex flex-col gap-1.5 rounded-lg outline-1 outline-transparent;
}

.proposal[data-selected="true"] {
  @apply outline-line-strong;
}

.old,
.next {
  @apply flex flex-col gap-3;
}

.old {
  @apply ink-text-small text-ink-secondary line-through;
}

.next {
  @apply -mx-1 rounded-md bg-diff-add-bg px-1 py-0.5;
}

.settle {
  @apply flex items-center gap-1;
}
</style>
