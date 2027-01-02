<script lang="ts" setup>
import type { CodePane } from "~/utils/editor/code/monaco";

const { lines, path } = defineProps<{ lines: string[]; path: string }>();

const host = useTemplateRef<HTMLElement>("host");
const pane = shallowRef<CodePane>();
const text = computed(() => lines.join("\n"));

onMounted(async () => {
  const monaco = await Monaco.load();
  if (!host.value) return;
  const model = Monaco.modelOf({ api: monaco, path, text: text.value });
  const look = { ...Monaco.look(), ...Monaco.SIZES.body };
  const editor = monaco.editor.create(host.value, { ...look, model, readOnly: true, wordWrap: "on" });
  pane.value = { api: monaco, editor };
});

watch(text, (next) => pane.value?.editor.getModel()?.setValue(next));

onBeforeUnmount(() => {
  pane.value?.editor.getModel()?.dispose();
  pane.value?.editor.dispose();
});
</script>

<template>
  <div ref="host" class="host" />
</template>

<style scoped>
.host {
  @apply min-h-0 flex-1;
}
</style>
