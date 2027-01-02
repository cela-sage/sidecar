<script lang="ts" setup>
const { name } = defineProps<{ name: string }>();

const emit = defineEmits<{ done: [] }>();

const { act } = $code();
const field = useTemplateRef<HTMLInputElement>("field");
const next = ref(name);

const save = async (): Promise<void> => {
  const wanted = next.value.trim();
  if (!wanted || wanted === name || (await act.rename(name, wanted))) return emit("done");
  field.value?.focus();
};

onMounted(() => {
  field.value?.focus();
  field.value?.setSelectionRange(name.lastIndexOf("/") + 1, name.length);
});
</script>

<template>
  <input
    ref="field"
    v-model="next"
    class="rename"
    aria-label="The branch's name"
    spellcheck="false"
    type="text"
    :readonly="act.isRunning"
    @blur="act.isRunning || emit('done')"
    @keydown.enter.prevent="save"
    @keydown.esc.stop="emit('done')"
  />
</template>

<style scoped>
.rename {
  @apply box-border h-7 w-full flex-none rounded-lg border-0 bg-surface-raised px-2.5 ink-text-body text-ink outline-2 -outline-offset-2 outline-focus-ring;
}
</style>
