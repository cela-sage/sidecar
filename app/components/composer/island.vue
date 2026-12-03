<script lang="ts" setup>
import { ArrowUp } from "@lucide/vue";

const prompt = $prompt();
const sc = useSidecar();
const tree = useOrgTree();
const pieces = usePromptPieces();
const input = useTemplateRef<{ focus: () => void }>("input");

const isShown = computed(() => !!sc.sessionKey.value && (!!pieces.value.length || !!prompt.text.trim()));

const send = (): void => {
  const key = sc.sessionKey.value;
  void prompt.send(key ? SpawnPlace.of(tree.value, key) : {});
};

const uploadAll = (files: File[]): void => {
  for (const file of files) void prompt.upload(file);
};

watch(
  () => prompt.focusAsked,
  () => void nextTick(() => input.value?.focus()),
);
</script>

<template>
  <Transition name="arrive">
    <UiSurface
      v-if="isShown"
      class="island"
      data-region="prompt-island"
      pad="none"
      shape="island"
      variant="glass-liquid"
    >
      <ComposerInput
        ref="input"
        v-model="prompt.text"
        label="Message this conversation"
        :pieces="pieces"
        placeholder="Message this conversation"
        @files="uploadAll"
        @remove="prompt.unattach"
        @send="send"
      />
      <button
        class="send plain-button focusable"
        aria-label="Send"
        data-tip="Send · {enter}"
        :disabled="prompt.isEmpty || prompt.isSending"
        type="button"
        @click="send"
      >
        <UiIcon :icon="ArrowUp" size="sm" />
      </button>
    </UiSurface>
  </Transition>
</template>

<style scoped>
.island {
  @apply absolute bottom-4 left-1/2 z-6 flex w-[min(calc(100%_-_32px),700px)] -translate-x-1/2 items-end gap-2 p-2.5 pl-3.5;
}

.island > :first-child {
  @apply flex-1;
}

.send {
  @apply inline-flex size-7.5 flex-none items-center justify-center rounded-full border-0 bg-invert text-on-invert;
}

.send:disabled {
  @apply bg-surface-raised text-ink-tertiary;
}

.arrive-enter-active,
.arrive-leave-active {
  @apply transition-[opacity,translate] duration-quick ease-out;
}

.arrive-enter-from,
.arrive-leave-to {
  @apply translate-y-2 opacity-0;
}

@media (prefers-reduced-motion: reduce) {
  .arrive-enter-from,
  .arrive-leave-to {
    @apply translate-y-0;
  }
}
</style>
