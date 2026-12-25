<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";

const remark = $remark();
const draft = $draft();
const prompt = $prompt();
const sidecar = $sidecar();
const tree = useOrgTree();
const pieces = usePromptPieces();
const input = useTemplateRef<{ focus: () => void }>("input");

const isShown = computed(() => !!sidecar.sessionKey && (!!pieces.value.length || !!draft.text.trim()));

const send = (): void => {
  const key = sidecar.sessionKey;
  void prompt.send(key ? SpawnPlace.of(tree.value, key) : {});
};

const uploadAll = (files: File[]): void => {
  for (const file of files) void draft.upload(file);
};

watch(
  () => draft.focusAsked,
  () => void nextTick(() => input.value?.focus()),
);
</script>

<template>
  <Transition name="arrive">
    <div v-if="isShown" class="island ink-composer" data-region="prompt-island">
      <ComposerInput
        ref="input"
        v-model="draft.text"
        label="Message this conversation"
        :pieces="pieces"
        placeholder="Message this conversation"
        @files="uploadAll"
        @open="remark.reopen"
        @remove="draft.remove"
        @send="send"
      />
      <Tooltip kbd="↵" label="Send">
        <button
          class="ink-composer__send"
          aria-label="Send"
          :disabled="draft.isEmpty || prompt.isSending"
          type="button"
          @click="send"
        >
          <Icon name="arrowUp" />
        </button>
      </Tooltip>
    </div>
  </Transition>
</template>

<style scoped>
.island {
  @apply absolute bottom-4 left-1/2 z-6 w-[min(calc(100%_-_32px),700px)] max-w-none -translate-x-1/2 shadow-float;
}

.island > :first-child {
  @apply flex-1 py-1.25;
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
