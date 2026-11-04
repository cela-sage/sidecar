<script lang="ts" setup>
import type { FoldKind } from "~/utils/prose-folds";

const { id, isMono, lead, meta, of, words } = defineProps<{
  id: string;
  isMono?: boolean;
  lead?: string;
  meta: string;
  of: FoldKind;
  words: string;
}>();

const conversation = inject(ProseKeys.conversation);
const folds = $folds();
const isMine = ref(false);
const isHidden = computed(() => !!conversation && folds.has(conversation, id));

const set = (isHiding: boolean): void => {
  if (!conversation) return;
  isMine.value = true;
  void folds.set({ key: conversation, id, isHidden: isHiding });
};

// Focus follows the reader's own click, and never a fold that another window made.
const land = (el: Element): void => {
  if (!isMine.value) return;
  isMine.value = false;
  const button = el instanceof HTMLButtonElement ? el : el.querySelector("button");
  button?.focus();
};
</script>

<template>
  <Transition name="fold" mode="out-in" @after-enter="land">
    <FoldStub v-if="isHidden" key="stub" :is-mono="isMono" :lead="lead" :meta="meta" :of="of" :words="words" @show="set(false)" />
    <FoldFrame v-else key="block" :label="`Hide this ${of}`" @hide="set(true)"><slot /></FoldFrame>
  </Transition>
</template>

<style scoped>
.fold-enter-active,
.fold-leave-active {
  @apply transition-opacity duration-(--duration-snappy) ease-out;
}

.fold-enter-from,
.fold-leave-to {
  @apply opacity-0;
}
</style>
