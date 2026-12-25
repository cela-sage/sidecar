<script lang="ts">
import { Button, Chip, ErrorLine, Tooltip } from "@cela/design";
import { useEventListener } from "@vueuse/core";
import { clamp } from "es-toolkit";
import type { FrameAnchor, FrameMark } from "~/types/frame";
import type { CodePane } from "~/utils/editor/code/monaco";
import type { FileContent } from "~~/shared/types/file";

interface Disk {
  hash: string;
  text: string;
}

// Module-wide, so an unsaved draft outlives switching files and leaving the face.
const disk = new Map<string, Disk>();
const unsaved = new Set<string>();
</script>

<script lang="ts" setup>
const { conversation, path, turn } = defineProps<{ conversation: string; path: string; turn?: number }>();

const comment = $comment();
const toasts = $toasts();
const failure = ref<{ path: string; text: string }>();
const host = useTemplateRef<HTMLElement>("host");
const content = ref<FileContent>();
const isDirty = ref(false);
const isStale = ref(false);
const { run: readFile } = useAction(api.file.read);
const { isPending: isSaving, run: saveFile } = useAction(api.file.save);
const { preview } = $saved();
const picks = $picks();
const zoom = ref(1);
const marks = ref<FrameMark[]>([]);
const anchors = ref<FrameAnchor[]>([]);
// Bumped on every read and save, so the rendering reloads whenever the disk may have moved.
const version = ref(0);

const pane = shallowRef<CodePane>();
const notes = useLineNotes({ path: () => path, surface: () => "files" });
let ticket = 0;

const file = computed(() => homePath(path));
const kind = computed(() => Preview.kindOf(path));
const canToggle = computed(() => !!kind.value && Preview.isText(path) && !!content.value && "text" in content.value);
// A binary or oversized file has no code to show, so it always renders; text renders while the toggle is on.
const isPreviewing = computed(() => {
  const got = content.value;
  if (!kind.value || !got) return false;
  return "text" in got ? preview.inFiles : got.reason === "binary" || got.reason === "too-large";
});
const src = computed(() => Preview.srcOf({ conversation, path, version: String(version.value) }));

const markDirty = (): void => {
  const model = pane.value?.editor.getModel();
  const opened = disk.get(path);
  isDirty.value = !!model && !!opened && model.getValue() !== opened.text;
  if (isDirty.value) unsaved.add(path);
  else unsaved.delete(path);
};

// A draft is kept over what the disk now says, and the save that follows is refused until it is reloaded.
const show = (got: Extract<FileContent, { text: string }>): void => {
  if (!pane.value) return;
  const { api: monaco, editor } = pane.value;
  const uri = monaco.Uri.file(got.path);
  const previous = editor.getModel();
  const held = monaco.editor.getModel(uri);
  const opened = disk.get(got.path);
  const isDraft = !!held && !!opened && held.getValue() !== opened.text;
  if (isDraft) isStale.value = opened.hash !== got.hash;
  else {
    disk.set(got.path, { hash: got.hash, text: got.text });
    isStale.value = false;
  }
  const model = held ?? monaco.editor.createModel(got.text, Monaco.languageOf(got.path), uri);
  if (!isDraft && model.getValue() !== got.text) model.setValue(got.text);
  editor.setModel(model);
  if (previous && previous !== model && !unsaved.has(previous.uri.fsPath)) previous.dispose();
  markDirty();
  notes.paint();
  revealAsked();
};

// Taken once, so reopening the file later lands where the reader left it rather than on the old ask.
const revealAsked = (): void => {
  const asked = picks.lines;
  const model = pane.value?.editor.getModel();
  if (!pane.value || !model || asked?.path !== path) return;
  const { api: monaco, editor } = pane.value;
  picks.lines = undefined;
  const last = model.getLineCount();
  const [from = 1, to = 1] = asked.lines.map((line) => clamp(line, 1, last));
  editor.revealLinesInCenter(from, to);
  editor.setSelection(new monaco.Range(from, 1, to, model.getLineMaxColumn(to)));
};

const pull = async (): Promise<void> => {
  const mine = ++ticket;
  const got = await readFile(conversation, path).catch((): FileContent => ({ path, reason: "missing" }));
  if (mine !== ticket) return;
  clearTimeout(slow);
  content.value = got;
  version.value++;
  if ("text" in got) show(got);
};

const save = async (): Promise<void> => {
  const at = path;
  const model = pane.value?.editor.getModel();
  const opened = disk.get(at);
  if (!model || !opened || isSaving.value || !isDirty.value) return;
  const text = model.getValue();
  failure.value = undefined;
  const got = await FileSaves.outcomeOf(saveFile(conversation, { base: opened.hash, path: at, text }));
  if ("refusal" in got) {
    if (at === path) isStale.value ||= got.isStale;
    failure.value = { path: at, text: got.refusal };
    return;
  }
  disk.set(at, { hash: got.hash, text });
  if (at === path) {
    isStale.value = false;
    version.value++;
    markDirty();
  }
  toasts.show(`Saved ${basename(at)}`);
};

// Forgetting what was opened makes the next read a fresh open, so the disk text replaces the draft.
const discard = async (): Promise<void> => {
  failure.value = undefined;
  disk.delete(path);
  unsaved.delete(path);
  await pull();
};

// No file field, as Review's file note: the tell already names it, and a line note's file is what paints the gutter.
const noteFile = (): void => {
  comment.take({ kind: "file", label: basename(path), tell: `About ${file.value}:` });
};

useEventListener(window, "beforeunload", (event: BeforeUnloadEvent) => {
  if (unsaved.size) event.preventDefault();
});

onMounted(async () => {
  const monaco = await Monaco.load();
  if (!host.value) return;
  const editor = monaco.editor.create(host.value, {
    ...Monaco.look(),
    fontSize: 12,
    glyphMargin: true,
    wordWrap: "on",
  });
  pane.value = { api: monaco, editor };
  notes.attach(pane.value);
  editor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => void save());
  editor.onDidChangeModelContent(markDirty);
  await pull();
});

let slow: ReturnType<typeof setTimeout> | undefined;

// The last file stays up while a quick read lands, so only a slow one blanks to the loading line.
watch(
  () => [conversation, path] as const,
  () => {
    zoom.value = 1;
    clearTimeout(slow);
    slow = setTimeout(() => (content.value = undefined), Motion.duration("quick"));
    void pull();
  },
);

// A turn that touched the file reloads it, unless a draft is open over it.
watch(
  () => turn,
  () => void pull(),
);

watch(() => picks.lines, revealAsked);

onBeforeUnmount(() => {
  clearTimeout(slow);
  const model = pane.value?.editor.getModel();
  if (model && !unsaved.has(model.uri.fsPath)) model.dispose();
  pane.value?.editor.dispose();
});
</script>

<template>
  <div class="editor" data-region="files-editor">
    <FaceActions>
      <template v-if="!isPreviewing">
        <Tooltip v-if="isStale" label="A turn changed this file while you were editing">
          <span class="state warn ink-text-caption" tabindex="0">changed on disk</span>
        </Tooltip>
        <span v-else-if="isDirty" class="state ink-text-caption">unsaved</span>
      </template>
      <PreviewZoom v-else-if="kind && Preview.isZoomable(kind)" v-model="zoom" />
      <Tooltip v-if="canToggle" label="Show the file rendered, off shows its code">
        <Chip
          data-region="files-preview"
          icon="eye"
          :pressed="preview.inFiles"
          @click="preview.inFiles = !preview.inFiles"
        >
          Preview
        </Chip>
      </Tooltip>
      <Tooltip :label="isPreviewing ? 'Note the whole file' : 'Note the whole file, ⌘⇧K notes the selected lines'">
        <Button size="sm" @click="noteFile">Note</Button>
      </Tooltip>
      <template v-if="!isPreviewing">
        <Button v-if="isDirty || isStale" size="sm" variant="ghost" @click="discard">Discard</Button>
        <Button :disabled="!isDirty || isSaving" kbd="⌘S" size="sm" @click="save">
          {{ isSaving ? "Saving…" : "Save" }}
        </Button>
      </template>
    </FaceActions>
    <ErrorLine v-if="failure && failure.path === path" class="failure" :text="failure.text" />
    <div class="body">
      <div v-show="content && 'text' in content && !isPreviewing" ref="host" class="host" data-region="files-viewer" />
      <SideQuestionZones v-if="pane" :api="pane.api" :editor="pane.editor" :place="file" surface="files" />
      <CommentLayer
        v-if="isPreviewing && (kind === 'markdown' || kind === 'page')"
        v-slot="{ inset }"
        :anchors="anchors"
        :marks="marks"
        scrolls
      >
        <PreviewStage
          v-model:zoom="zoom"
          :file="file"
          :inset="inset"
          :kind="kind"
          :src="src"
          @anchors="anchors = $event"
          @marks="marks = $event"
        />
      </CommentLayer>
      <PreviewStage v-else-if="isPreviewing && kind" v-model:zoom="zoom" :kind="kind" :src="src" />
      <p v-else-if="content && 'reason' in content" class="empty">{{ FileSaves.UNSHOWN[content.reason] }}</p>
      <p v-else-if="!content" class="empty">Reading the file…</p>
    </div>
  </div>
</template>

<style scoped>
.editor {
  @apply flex min-h-0 flex-1 flex-col bg-surface-raised text-ink [--ink-fill:var(--surface)];
}

.failure {
  @apply flex-none border-b border-b-line px-3 py-2;
}

.state {
  @apply flex-none text-ink-tertiary;
}

.state.warn {
  @apply text-caution;
}

.body {
  @apply relative flex min-h-0 flex-1;
}

.host {
  @apply size-full min-h-0;
}

.empty {
  @apply m-0 flex-1 p-4 text-center ink-text-small text-ink-secondary;
}
</style>
