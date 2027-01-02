<script lang="ts" setup>
import type { CodeBlameAsk } from "~~/shared/api/code";
import type { CodePane } from "~/utils/editor/code/monaco";

const { blame, line, lines, path } = defineProps<{
  lines: string[];
  path: string;
  blame?: CodeBlameAsk;
  line?: number;
}>();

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
  if (line) Monaco.goTo(editor, line);
});

watch(text, (next) => pane.value?.editor.getModel()?.setValue(next));

onBeforeUnmount(() => {
  pane.value?.editor.getModel()?.dispose();
  pane.value?.editor.dispose();
});
</script>

<template>
  <div ref="host" class="host">
    <template v-if="pane && blame">
      <CodeWriter :api="pane.api" :ask="blame" :editor="pane.editor" />
      <CodeEdit :api="pane.api" :ask="blame" :editor="pane.editor" :file="path" />
    </template>
  </div>
</template>

<style scoped>
.host {
  @apply min-h-0 flex-1;
}
</style>
