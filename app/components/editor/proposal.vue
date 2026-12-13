<script lang="ts" setup>
import { Button, Tooltip } from "@cela/design";
import { NodeViewWrapper, nodeViewProps } from "@tiptap/vue-3";
import type { ProposalOptions, ProposalSettle } from "~/utils/editor/proposal";

const props = defineProps(nodeViewProps);

const isSettling = ref(false);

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
    <Prose class="old" :value="String(node.attrs.old)" />
    <Prose class="next" :value="String(node.attrs.next)" />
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

.old {
  @apply ink-text-meta text-ink-secondary line-through;
}

.next {
  @apply -mx-1 rounded-md bg-diff-add-bg px-1 py-0.5;
}

.settle {
  @apply flex items-center gap-1;
}
</style>
