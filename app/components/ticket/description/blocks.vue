<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import CodeBlock from "@tiptap/extension-code-block";
import { EditorContent, VueNodeViewRenderer, useEditor } from "@tiptap/vue-3";
import { useDebounceFn } from "@vueuse/core";
import TicketFence from "~/components/ticket/description/fence.vue";
import { BlockTone, TicketBlocks } from "~/utils/ticket/blocks";
import type { ArtifactUpload } from "~~/shared/types/artifact";
import type { FileContent, FileSave } from "~~/shared/types/files";
import { TicketSource } from "~~/shared/utils/ticket";

const { slug } = defineProps<{ slug: string }>();

interface Disk {
  hash: string;
  text: string;
}

const SAVE_MS = 800;

const chrome = useChrome();
const picker = useTemplateRef<HTMLInputElement>("picker");
const disk = shallowRef<Disk>();
const unread = ref<string>();
const isDirty = ref(false);

let saving: Promise<boolean> = Promise.resolve(true);

const base = computed(() => `/api/artifacts/${encodeURIComponent(slug)}`);

const write = async (body: string): Promise<boolean> => {
  const opened = disk.value;
  if (!opened) return true;
  const text = TicketSource.withBody(opened.text, body);
  if (text === opened.text) return true;
  const reply = await $fetch<FileSave>(`${base.value}/source`, {
    body: { base: opened.hash, text },
    method: "PUT",
  }).catch(() => undefined);
  if (!reply?.saved) {
    chrome.toast(
      reply ? "The file changed on disk since you opened it" : "The save never reached the sidecar",
      "destructive",
    );
    return false;
  }
  disk.value = { hash: reply.hash, text };
  return true;
};

const writeAfter = async (previous: Promise<boolean>, body: string): Promise<boolean> => {
  await previous;
  return write(body);
};

const save = (): Promise<boolean> => {
  if (!editor.value || !isDirty.value) return saving;
  isDirty.value = false;
  saving = writeAfter(saving, editor.value.getMarkdown());
  return saving;
};

const autosave = useDebounceFn(() => void save(), SAVE_MS);

const upload = async (image: File): Promise<void> => {
  const got = await $fetch<ArtifactUpload>(`${base.value}/uploads`, {
    body: image,
    headers: { "content-type": image.type },
    method: "POST",
  }).catch((error: unknown) => {
    chrome.toast(failReason(error) ?? "The image did not upload", "destructive");
    return undefined;
  });
  if (got) editor.value?.chain().focus().setImage({ alt: image.name, src: got.link }).run();
};

const take = (files?: FileList): boolean => {
  const images = [...(files ?? [])].filter((file) => file.type.startsWith("image/"));
  for (const image of images) void upload(image);
  return images.length > 0;
};

const editor = useEditor({
  editable: false,
  editorProps: {
    handleDrop: (_view, event) => take(event.dataTransfer?.files),
    handlePaste: (_view, event) => take(event.clipboardData?.files),
  },
  extensions: TicketBlocks.extensions(CodeBlock.extend({ addNodeView: () => VueNodeViewRenderer(TicketFence) })),
  onUpdate: () => {
    isDirty.value = true;
    void autosave();
  },
});

const tone = (picked: BlockTone | undefined, close: () => void): void => {
  const chain = editor.value?.chain().focus();
  if (picked) chain?.setMark("tone", { tone: picked }).run();
  else chain?.unsetMark("tone").run();
  close();
};

const pick = (event: Event): void => {
  if (!(event.target instanceof HTMLInputElement)) return;
  take(event.target.files ?? undefined);
  event.target.value = "";
};

onMounted(async () => {
  const got = await $fetch<FileContent>(`${base.value}/source`).catch(() => undefined);
  if (!got || !("text" in got)) {
    unread.value = "The description could not be read.";
    return;
  }
  disk.value = { hash: got.hash, text: got.text };
  editor.value?.commands.setContent(TicketSource.split(got.text).body, { contentType: "markdown", emitUpdate: false });
  editor.value?.setEditable(true);
  editor.value?.commands.focus();
});

onBeforeUnmount(() => void save());

defineExpose({ finish: save });
</script>

<template>
  <div class="blocks" data-region="ticket-blocks">
    <div class="tools">
      <Tooltip label="Add an image">
        <IconButton icon="imagePlus" label="Add an image" size="sm" @click="picker?.click()" />
      </Tooltip>
      <Tooltip label="Add two columns">
        <IconButton
          icon="columns"
          label="Add two columns"
          size="sm"
          @click="editor?.chain().focus().insertContent(TicketBlocks.columnsOf(2)).run()"
        />
      </Tooltip>
      <Popover placement="bottom" width="w-40">
        <template #trigger>
          <Tooltip label="Colour the selection">
            <IconButton icon="palette" label="Colour the selection" size="sm" />
          </Tooltip>
        </template>
        <template #default="{ close }">
          <MenuRow v-for="one in BlockTone" :key="one" @click="tone(one, close)">
            <i class="swatch" :data-tone="one" />{{ one }}
          </MenuRow>
          <MenuRow @click="tone(undefined, close)">none</MenuRow>
        </template>
      </Popover>
      <span class="grow" />
      <slot />
      <input ref="picker" accept="image/*" class="picker" multiple type="file" @change="pick" />
    </div>
    <p v-if="unread" class="state error">{{ unread }}</p>
    <EditorContent v-else class="page scrollbar-none" :editor="editor" />
  </div>
</template>

<style scoped>
.blocks {
  @apply flex min-h-0 flex-1 flex-col;
}

.tools {
  @apply flex h-10 flex-none items-center gap-1 border-b border-b-line px-3;
}

.grow {
  @apply flex-1;
}

.picker {
  @apply hidden;
}

.state {
  @apply m-0 text-center ink-text-body text-ink-secondary;
}

.state.error {
  @apply text-danger;
}

.swatch {
  @apply size-3 flex-none rounded-full bg-current;
}

.page {
  @apply min-h-0 flex-1 overflow-y-auto pb-(--float-clear);
}

.page :deep(.tiptap) {
  @apply mx-auto flex min-h-full w-full max-w-190 flex-col gap-3 px-6 py-6 ink-text-body leading-relaxed outline-none;
}

.page :deep(.tiptap h1) {
  @apply m-0 ink-text-title font-medium;
}

.page :deep(.tiptap h2) {
  @apply m-0 mt-3 ink-text-subheading;
}

.page :deep(.tiptap h3) {
  @apply m-0 mt-2 ink-text-body-strong;
}

.page :deep(.tiptap p) {
  @apply m-0;
}

.page :deep(.tiptap ul),
.page :deep(.tiptap ol) {
  @apply m-0 flex flex-col gap-1 pl-5;
}

.page :deep(.tiptap blockquote) {
  @apply m-0 border-l-2 border-l-line-strong pl-3.5 text-ink-secondary;
}

.page :deep(.tiptap pre) {
  @apply m-0 overflow-x-auto rounded-xl bg-surface-raised p-3 ink-text-meta font-mono;
}

.page :deep(.tiptap :not(pre) > code) {
  @apply rounded-sm bg-surface-raised px-1 font-mono;
}

.page :deep(.tiptap img) {
  @apply max-w-full rounded-xl;
}

.page :deep(.tiptap a) {
  @apply text-ink-secondary underline;
}

.page :deep(.tiptap [data-columns]) {
  @apply grid auto-cols-fr grid-flow-col gap-5;
}

.page :deep(.tiptap [data-column]) {
  @apply flex min-w-0 flex-col gap-3 rounded-lg outline-1 outline-line outline-dashed;
}

.page :deep([data-tone="error"]),
.swatch[data-tone="error"] {
  @apply text-danger;
}

.page :deep([data-tone="warning"]),
.swatch[data-tone="warning"] {
  @apply text-ink;
}

.page :deep([data-tone="success"]),
.swatch[data-tone="success"] {
  @apply text-success;
}

.page :deep([data-tone="info"]),
.swatch[data-tone="info"] {
  @apply text-ink-secondary;
}

.page :deep([data-tone="accent"]),
.swatch[data-tone="accent"] {
  @apply text-ink-secondary;
}
</style>
