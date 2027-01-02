<script lang="ts" setup>
import { Button, ErrorLine } from "@cela/design";
import { useEventListener } from "@vueuse/core";
import type { CodePane } from "~/utils/editor/code/monaco";

const { slug } = defineProps<{ slug: string }>();

const emit = defineEmits<{ saved: [at: string] }>();

const task = $task();
const host = useTemplateRef<HTMLElement>("host");
const box = useTemplateRef<{ focus: () => void }>("box");
const pane = shallowRef<CodePane>();
const unread = ref<string>();
const at = { pane, slug: () => slug };

const text = useWorkstreamText({ ...at, onSaved: (when) => emit("saved", when) });
const { discard, draft, failure, isStale } = text;
const tuning = useTune({ ...at, text });
const { pending, tune, words, zone } = tuning;
const paste = useImagePaste({ ...at, text });

const openTune = (): void => {
  if (tune.value) box.value?.focus();
  else tuning.open();
};

const finish = async (): Promise<boolean> => {
  if (tune.value && !text.isHeld.value) tuning.close();
  return text.save();
};

useEventListener(host, "paste", (event) => void paste(event), { capture: true });
useEventListener(window, "beforeunload", (event: BeforeUnloadEvent) => {
  if (text.isUnsaved()) event.preventDefault();
});

watch(() => task.tuneAsks, openTune);

// The ⌘⇧K action registers after Monaco's own keys, so it tunes instead of deleting the line.
onMounted(async () => {
  const monaco = await Monaco.load();
  if (!host.value) return;
  const editor = monaco.editor.create(host.value, {
    ...Monaco.look(),
    fontSize: 13,
    quickSuggestions: false,
    wordBasedSuggestions: "off",
    wordWrap: "on",
  });
  pane.value = { api: monaco, editor };
  tuning.attach(pane.value);
  editor.addAction({
    contextMenuGroupId: "navigation",
    contextMenuOrder: 0,
    id: "sidecar.tune",
    keybindings: [monaco.KeyMod.CtrlCmd | monaco.KeyMod.Shift | monaco.KeyCode.KeyK],
    label: "Tune with the assistant",
    run: openTune,
  });
  editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => void text.save());
  editor.onDidChangeModelContent(text.edited);
  const got = await text.pull();
  if (!host.value) return;
  if (!got) {
    unread.value = "The workstream's markdown could not be read.";
    return;
  }
  editor.setModel(monaco.editor.createModel(got.text, "markdown"));
  editor.focus();
});

onBeforeUnmount(() => {
  if (text.isUnsaved()) void text.save();
  pane.value?.editor.getModel()?.dispose();
  pane.value?.editor.dispose();
});

defineExpose({ finish });
</script>

<template>
  <div class="editor" data-region="task-editor">
    <div class="code">
      <div v-if="failure" class="failure">
        <ErrorLine :text="failure" />
        <Button v-if="isStale" size="sm" variant="ghost" @click="discard">Discard</Button>
      </div>
      <div ref="host" class="host" data-region="task-markdown" />
      <p v-if="unread" class="state unread">{{ unread }}</p>
    </div>
    <WorkstreamPreview :slug="slug" :text="pending ?? draft" />
    <Teleport v-if="tune" :to="zone">
      <WorkstreamTune
        ref="box"
        v-model="tune.instruction"
        :error="tune.failure"
        :phase="tune.phase"
        :proposal="tune.proposal"
        :scope="tune.scope"
        :sections="tune.sections"
        :words="words"
        @cancel="tuning.cancel"
        @discard="tuning.settle('revert')"
        @keep="tuning.settle('accept')"
        @stop="tuning.stop"
        @tune="tuning.run"
      />
    </Teleport>
  </div>
</template>

<style scoped>
.editor {
  @apply grid min-h-0 flex-1 grid-cols-2;
}

.code {
  @apply flex min-h-0 min-w-0 flex-col bg-surface-raised text-ink;
}

.failure {
  @apply flex flex-none items-center justify-between gap-2 border-b border-b-line bg-surface-raised px-3 py-1.5;
}

.host {
  @apply min-h-0 flex-1;
}

.state {
  @apply state-line;
}

.unread {
  @apply flex-1 p-4 text-center text-danger;
}
</style>
