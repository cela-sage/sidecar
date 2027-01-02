<script lang="ts" setup>
import type { CodeBlameAsk } from "~~/shared/api/code";
import type { CodePane } from "~/utils/editor/code/monaco";

const {
  blame,
  hasSaid = false,
  line,
  lines,
  path,
  tree,
} = defineProps<{
  lines: string[];
  path: string;
  blame?: CodeBlameAsk;
  hasSaid?: boolean;
  line?: number;
  tree?: string;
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
  if (line) Monaco.goTo(editor, { column: 1, lineNumber: line });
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
      <CodeSaid v-if="hasSaid" :api="pane.api" :ask="blame" :editor="pane.editor" :file="path" />
      <CodeEdit :api="pane.api" :ask="blame" :editor="pane.editor" :file="path" />
      <CodeSense v-if="tree" :api="pane.api" :editor="pane.editor" :file="path" :path="blame.path" :tree="tree" />
    </template>
  </div>
</template>

<style scoped>
.host {
  @apply min-h-0 flex-1;
}
</style>
