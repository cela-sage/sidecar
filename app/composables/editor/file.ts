import type { Editor, EditorOptions } from "@tiptap/core";
import CodeBlock from "@tiptap/extension-code-block";
import { Table } from "@tiptap/extension-table";
import { VueNodeViewRenderer, useEditor } from "@tiptap/vue-3";
import { useDebounceFn } from "@vueuse/core";
import EditorAtom from "~/components/editor/atom.vue";
import EditorCallout from "~/components/editor/callout.vue";
import EditorCard from "~/components/editor/card.vue";
import EditorProposal from "~/components/editor/proposal.vue";
import EditorTable from "~/components/editor/table.vue";
import EditorToDo from "~/components/editor/to-do.vue";
import EditorToggle from "~/components/editor/toggle.vue";
import EditorFence from "~/components/editor/fence.vue";
import { Callout, EditorComponents, EditorNodes, EditorSource, Proposal, Toggle } from "~/utils/editor";
import type { ProposalSettle } from "~/utils/editor/proposal";
import type { ArtifactUpload } from "~~/shared/types/artifact";
import type { FileContent, FileSave } from "~~/shared/types/files";

export interface EditorFileOptions {
  editorProps?: EditorOptions["editorProps"];
  isFocused?: boolean;
  slug: () => string;
  unmapped: () => void;
  unreadable: string;
}

export interface EditorFile {
  editor: ReturnType<typeof useEditor>;
  refresh: () => Promise<void>;
  save: () => Promise<boolean>;
  settle: (settle: ProposalSettle) => Promise<void>;
  take: (files?: FileList) => boolean;
  unread: ReturnType<typeof ref<string>>;
}

const SAVE_MS = 800;

const codecOf = ({ markdown, schema }: Editor): EditorSource.Codec | undefined => markdown && { markdown, schema };

// The file is read again at the moment of each write, so a stamp, comment or edit that landed meanwhile is patched around.
export const useEditorFile = ({
  editorProps,
  isFocused = false,
  slug,
  unmapped,
  unreadable,
}: EditorFileOptions): EditorFile => {
  const chrome = useChrome();
  const unread = ref<string>();
  const isDirty = ref(false);

  let opened: EditorSource.Opened | undefined;
  let saving: Promise<boolean> = Promise.resolve(true);

  const base = computed(() => `/api/artifacts/${encodeURIComponent(slug())}`);

  const read = (): Promise<FileContent | undefined> =>
    $fetch<FileContent>(`${base.value}/source`).catch(() => undefined);

  const fail = (message: string): false => {
    chrome.toast(message, "destructive");
    return false;
  };

  const show = (view: Editor, next: EditorSource.Opened): void => {
    const { from, to } = view.state.selection;
    view.commands.setContent(EditorSource.doc(next), { emitUpdate: false });
    const end = view.state.doc.content.size;
    view.commands.setTextSelection({ from: Math.min(from, end), to: Math.min(to, end) });
  };

  const landed = (next: EditorSource.Opened | undefined): true => {
    opened = next;
    if (!next) unmapped();
    return true;
  };

  const write = async (): Promise<boolean> => {
    const got = await read();
    const view = editor.value;
    const codec = view && codecOf(view);
    if (!got || !("text" in got) || !view || !codec || !opened) return fail("The save never reached the sidecar");
    const saved = EditorSource.write({ codec, doc: view.state.doc.children, fresh: got.text, opened });
    if (!saved) return fail("The file changed on disk where you were editing");
    if (saved.reload && saved.opened) show(view, saved.opened);
    opened = saved.disk;
    if (saved.text === got.text) return true;
    const reply = await $fetch<FileSave>(`${base.value}/source`, {
      body: { base: got.hash, text: saved.text },
      method: "PUT",
    }).catch(() => undefined);
    if (reply?.saved) return landed(saved.opened);
    isDirty.value = true;
    if (!reply) return fail("The save never reached the sidecar");
    void autosave();
    return false;
  };

  const writeAfter = async (previous: Promise<boolean>): Promise<boolean> => {
    await previous;
    return write();
  };

  const save = (): Promise<boolean> => {
    if (!editor.value || !isDirty.value) return saving;
    isDirty.value = false;
    saving = writeAfter(saving);
    return saving;
  };

  const autosave = useDebounceFn(() => void save(), SAVE_MS);

  // An edit not yet saved takes the change from disk on its own write, which merges it.
  const refresh = async (): Promise<void> => {
    await saving;
    const got = await read();
    const view = editor.value;
    const codec = view && codecOf(view);
    if (isDirty.value || !got || !("text" in got) || !view || !codec || got.text === opened?.text) return;
    const next = EditorSource.open(got.text, codec);
    if (!next) return unmapped();
    opened = next;
    show(view, next);
  };

  const settle = async ({ action, id }: ProposalSettle): Promise<void> => {
    await save();
    await $fetch(`${base.value}/edit`, { body: { action, id }, method: "POST" }).catch((error: unknown) => {
      chrome.toast(failReason(error) ?? "That change could not be settled", "destructive");
    });
    await refresh();
  };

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
      ...editorProps,
    },
    extensions: EditorNodes.extensions({
      card: EditorComponents.Card.extend({ addNodeView: () => VueNodeViewRenderer(EditorCard) }),
      fence: CodeBlock.extend({ addNodeView: () => VueNodeViewRenderer(EditorFence) }),
      proposal: Proposal.extend({ addNodeView: () => VueNodeViewRenderer(EditorProposal) }).configure({ settle }),
      state: EditorComponents.State.extend({ addNodeView: () => VueNodeViewRenderer(EditorAtom) }),
      table: Table.extend({ addNodeView: () => VueNodeViewRenderer(EditorTable) }),
      tag: EditorComponents.Tag.extend({ addNodeView: () => VueNodeViewRenderer(EditorAtom) }),
      toDo: EditorNodes.toDo.extend({ addNodeView: () => VueNodeViewRenderer(EditorToDo) }),
      toggle: Toggle.extend({ addNodeView: () => VueNodeViewRenderer(EditorToggle) }),
      callout: Callout.extend({ addNodeView: () => VueNodeViewRenderer(EditorCallout) }),
    }),
    onUpdate: () => {
      isDirty.value = true;
      void autosave();
    },
  });

  onMounted(async () => {
    const got = await read();
    const view = editor.value;
    const codec = view && codecOf(view);
    opened = got && "text" in got && codec ? EditorSource.open(got.text, codec) : undefined;
    if (!view || !opened) {
      unread.value = unreadable;
      return;
    }
    view.commands.setContent(EditorSource.doc(opened), { emitUpdate: false });
    view.setEditable(true);
    if (isFocused) view.commands.focus("start", { scrollIntoView: true });
  });

  onBeforeUnmount(() => void save());

  return { editor, refresh, save, settle, take, unread };
};
