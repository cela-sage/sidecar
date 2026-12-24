<script lang="ts" setup>
const { given = "" } = defineProps<{ given?: string }>();
const emit = defineEmits<{ close: [title: string] }>();

const title = ref(given);
const box = useTemplateRef<HTMLTextAreaElement>("box");
let isClosed = false;

// Enter takes the box away, which blurs it, and both mean the same once.
const close = (text: string): void => {
  if (isClosed) return;
  isClosed = true;
  emit("close", text.trim());
};

onMounted(() => box.value?.focus());
</script>

<template>
  <textarea
    ref="box"
    v-model="title"
    aria-label="New ticket"
    class="new"
    maxlength="160"
    placeholder="What needs doing?"
    rows="2"
    @blur="close(title)"
    @keydown.enter.prevent="close(title)"
    @keydown.esc.stop.prevent="close('')"
  />
</template>

<style scoped>
.new {
  @apply box-border block w-full flex-none resize-none rounded-lg border-0 bg-surface-raised p-3 ink-text-body-lg font-medium text-ink ring-1 ring-line-strong outline-none ring-inset placeholder:text-ink-tertiary;
  animation: bubble-in var(--duration-base) var(--ease-out);
}
</style>
