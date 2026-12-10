<script lang="ts" setup>
import { AgentAvatar } from "@cela/design";

const quick = $quickPrompt();
const box = useTemplateRef<HTMLTextAreaElement>("box");

onMounted(() => box.value?.focus());
</script>

<template>
  <Teleport to="body">
    <div class="scrim" data-region="quick-prompt">
      <section aria-label="Ask Chief of Staff" aria-modal="true" class="panel" role="dialog">
        <div class="head">
          <AgentAvatar :size="28" v-bind="faceOf({ name: 'Chief of Staff', role: 'EA' })" />
          <textarea
            ref="box"
            v-model="quick.text"
            aria-label="Ask Chief of Staff"
            class="box"
            placeholder="Ask Chief of Staff"
            rows="1"
          />
          <kbd class="esc ink-kbd">esc</kbd>
        </div>
      </section>
    </div>
  </Teleport>
</template>

<style scoped>
.scrim {
  @apply fixed inset-0 z-40 flex items-start justify-center bg-scrim pt-37;
}

.panel {
  @apply flex w-170 flex-col overflow-hidden rounded-xl bg-surface shadow-float;
  max-width: calc(100vw - --spacing(8));
}

.head {
  @apply flex items-start gap-3.5 px-5 pt-4.5 pb-4;
}

.box {
  @apply m-0 min-h-7 min-w-0 flex-1 resize-none border-0 bg-transparent p-0 ink-text-heading leading-7 font-normal tracking-normal text-ink outline-none placeholder:text-ink-tertiary;
}

.esc {
  @apply mt-1.5 flex-none text-ink-tertiary;
}
</style>
