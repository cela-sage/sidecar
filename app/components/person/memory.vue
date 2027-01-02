<script lang="ts" setup>
import { ErrorLine, RuleEditor } from "@cela/design";

const { conversation } = defineProps<{ conversation: string }>();

const talker = useTalker(() => conversation);
const memory = useAgentMemory(conversation);
const { failure, isRead, isSaved, parts } = memory;

const rules = computed({ get: () => memory.rules.value, set: memory.edit });
</script>

<template>
  <section class="stage" data-region="memory" aria-label="Memory">
    <RuleEditor v-if="isRead" v-model="rules" :agent="talker.face" class="editor" :parts="parts">
      <template #head>
        <span v-if="isSaved" class="note" role="status">Saved</span>
      </template>
    </RuleEditor>
    <ErrorLine v-if="failure" class="failure" :text="failure" />
  </section>
</template>

<style scoped>
.stage {
  @apply mx-auto flex h-full min-h-0 max-w-180 flex-col gap-3 p-4;
}

.editor {
  @apply min-h-0 flex-initial;
}

.note {
  @apply ink-text-small text-ink-tertiary;
}

.failure {
  @apply m-0 flex-none px-3;
}
</style>
