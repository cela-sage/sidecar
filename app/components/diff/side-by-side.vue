<script lang="ts">
import { ErrorLine, IconButton, Tooltip } from "@cela/design";
import { useIntersectionObserver } from "@vueuse/core";
import type * as MonacoApi from "monaco-editor";
import type { CommentOffer, CommentSpot } from "~/composables/chrome/state";
import { EditorBlame, type BlameMark, type Blames } from "~/utils/monaco/blame";
import { EditorNotes, type LineSpan, type NoteAt, type NoteOffer, type Notes } from "~/utils/editor/code/notes";
import { EditorPicks, type PickMarks, type Picks } from "~/utils/editor/code/picks";
import type { FileSave } from "~~/shared/types/file";
import type { ReviewFile } from "~~/shared/types/review";

interface Base {
  hash?: string;
  text: string;
}

// Module-wide, so an unsaved edit outlives switching files.
const drafts = new Map<string, { base: Base; text: string }>();

// Module-wide too, so two cards of one file never share a model URI.
let modelSeq = 0;
</script>

<script lang="ts" setup>
type Side = "old" | "new";

interface HunkAt {
  change: number;
  top: number;
}

const {
  file,
  isCompact = true,
  isWrapped = true,
  isReadonly = false,
  isBusy = false,
  isFill = false,
  marks,
  blame = [],
} = defineProps<{
  file: ReviewFile;
  isCompact?: boolean;
  isWrapped?: boolean;
  /** History only reads; Review also edits the right pane and takes whole hunks. */
  isReadonly?: boolean;
  isBusy?: boolean;
  /** Fills a parent with a height of its own; otherwise the diff is as tall as its lines, up to --transcript-max-h. */
  isFill?: boolean;
  marks?: { old: PickMarks; new: PickMarks };
  blame?: BlameMark[];
}>();

const emit = defineEmits<{
  blame: [line: number];
  box: [side: Side, line: number];
  hunk: [change: number, isAccept: boolean, event: MouseEvent];
}>();

defineSlots<{ hunk?: (props: { change: number }) => unknown }>();

const hasHunkSlot = !!useSlots().hunk;

const LINE_HEIGHT = 18;
const READABLE_CHARS = 36;
const GUTTER_CHARS = 8;
const ESTIMATE_MAX = 480;

const chrome = useChrome();
const tray = useTray();
const sc = useSidecar();
const review = useReview();
const host = useTemplateRef<HTMLElement>("host");
const isEditable = computed(() => !isReadonly && !file.isDeleted);
const isDirty = ref(false);
const isSaving = ref(false);
const saveFailure = ref<string>();
// A turn can touch dozens of files, so a card builds its editor only once it scrolls near the view.
const isNear = ref(isFill);
const contentHeight = ref(
  Math.min(Math.max(file.original.length, file.current.length) * LINE_HEIGHT + 8, ESTIMATE_MAX),
);
const hunks = ref<HunkAt[]>([]);
const seam = ref(0);
const asking = shallowRef<{ api: typeof MonacoApi; editor: MonacoApi.editor.ICodeEditor }>();

let api: typeof MonacoApi | undefined;
let diff: MonacoApi.editor.IStandaloneDiffEditor | undefined;
let models: MonacoApi.editor.ITextModel[] = [];
let pens: Notes[] = [];
let picks: Picks[] = [];
let blames: Blames | undefined;
const textOf = (lines: readonly string[]): string => {
  return lines.join("\n");
};

let base: Base = { hash: file.hash, text: textOf(file.current) };

const shown = computed(() => homePath(file.path));
const notes = computed(() => tray.items.value.filter((item) => item.file === shown.value && !!item.path));

const editorOf = (side: Side): MonacoApi.editor.ICodeEditor | undefined => {
  return side === "old" ? diff?.getOriginalEditor() : diff?.getModifiedEditor();
};

// The two panes scroll together, so a hunk's top in whichever pane holds its lines is where its arrows sit.
const placeHunks = (): void => {
  const original = editorOf("old");
  const modified = editorOf("new");
  if ((isReadonly && !hasHunkSlot) || !original || !modified) return;
  seam.value = original.getLayoutInfo().width;
  hunks.value = file.changes.map((change, index) => {
    const pane = change.newEnd > change.newStart ? modified : original;
    const line = (change.newEnd > change.newStart ? change.newStart : change.oldStart) + 1;
    return { change: index, top: pane.getTopForLineNumber(line) - pane.getScrollTop() };
  });
};

// History reads the same diff, and only Review's new side has a place to put the answer.
const noteSpot = (side: Side, { lines, quote }: NoteAt): CommentSpot => {
  const span = EditorNotes.spanOf(lines);
  const where = side === "old" ? `original ${span}` : span;
  const label = `${basename(file.path)}:${lines[0] === lines[1] ? lines[0] : lines.join("-")}`;
  const canAsk = !isReadonly && side === "new";
  return {
    ask: canAsk
      ? {
          label,
          lines,
          path: file.path,
          place: shown.value,
          quote,
          surface: "review",
          where: `${span} of ${shown.value}`,
        }
      : undefined,
    excerpt: quote,
    file: shown.value,
    kind: "line",
    label,
    path: where,
    quote,
    tell: side === "old" ? `About the original ${span} of ${shown.value}:` : `About ${span} of ${shown.value}:`,
  };
};

const openNote = (side: Side, at: NoteAt): void => {
  chrome.comment.take(noteSpot(side, at));
};

let offered: CommentOffer | undefined;

const offerNote = (side: Side, at?: NoteOffer): void => {
  chrome.comment.withdraw(offered);
  offered = at && { end: at.end, spot: noteSpot(side, at) };
  if (offered) chrome.comment.offer(offered);
};

const paintNotes = (): void => {
  for (const [index, side] of (["old", "new"] as const).entries()) {
    const spans = notes.value.flatMap((item) => {
      const isOriginal = item.path?.startsWith("original") ?? false;
      const lines: LineSpan | undefined = EditorNotes.parse(item.path ?? "");
      return lines && isOriginal === (side === "old") ? [{ lines, text: item.text }] : [];
    });
    pens[index]?.paint(spans);
  }
};

const markDirty = (): void => {
  isDirty.value = !!models[1] && models[1].getValue() !== base.text;
};

// A draft is kept over what the disk now says, and the save that follows is refused until the edit is undone.
const followDisk = (modified: MonacoApi.editor.ITextModel): void => {
  const next = textOf(file.current);
  const mine = modified.getValue();
  if (mine === base.text || mine === next) {
    base = { hash: file.hash, text: next };
    if (mine !== next) modified.setValue(next);
  }
  markDirty();
};

const save = async (): Promise<void> => {
  const modified = models[1];
  const conversation = sc.sessionKey.value;
  if (!modified || !conversation || !base.hash || !isEditable.value || !isDirty.value || isSaving.value) return;
  const text = modified.getValue();
  isSaving.value = true;
  saveFailure.value = undefined;
  try {
    const reply = await $fetch<FileSave>(`/api/sessions/${encodeURIComponent(conversation)}/files/content`, {
      body: { base: base.hash, path: file.path, text },
      method: "PUT",
    });
    if (reply.saved) {
      base = { hash: reply.hash, text };
      markDirty();
      chrome.toast(`Saved ${basename(file.path)}`);
    } else if (reply.reason === "changed-on-disk") {
      saveFailure.value = "The file changed on disk since this diff loaded. Undo your edit to load it.";
    } else {
      saveFailure.value = "That file can't be saved from here.";
    }
  } catch {
    saveFailure.value = withNextStep("The save never reached Sidecar", "Save again once Sidecar is back.");
  } finally {
    isSaving.value = false;
  }
};

// The URI's extension picks the language, and a sequence keeps two cards of one file apart.
const setModels = (): void => {
  if (!api || !diff) return;
  const [original, modified] = models;
  if (original && modified) {
    if (original.getValue() !== textOf(file.original)) original.setValue(textOf(file.original));
    followDisk(modified);
    return;
  }
  const seq = ++modelSeq;
  const uriOf = (side: string): MonacoApi.Uri =>
    api!.Uri.from({ path: `/${side}-${seq}/${basename(file.path)}`, scheme: "inmemory" });
  const draft = isReadonly ? undefined : drafts.get(file.path);
  if (draft) base = draft.base;
  models = [
    api.editor.createModel(textOf(file.original), Monaco.languageOf(file.path), uriOf("original")),
    api.editor.createModel(draft?.text ?? textOf(file.current), Monaco.languageOf(file.path), uriOf("modified")),
  ];
  models[1]!.onDidChangeContent(markDirty);
  diff.setModel({ modified: models[1]!, original: models[0]! });
  followDisk(models[1]!);
};

// Two sides each keep a line a person reads, or the diff draws as one column, and Blame's column counts against its side.
const inlineBelow = (marks: BlameMark[]): number => {
  const width = diff?.getModifiedEditor().getOption(api!.editor.EditorOption.fontInfo).typicalHalfwidthCharacterWidth;
  const char = width || 7.2;
  return Math.ceil((2 * (GUTTER_CHARS + READABLE_CHARS) + (marks.length ? EditorBlame.EXTRA_CHARS : 0)) * char);
};

// A card inside History's scrolling list hands the wheel back once its own lines run out.
const build = async (): Promise<void> => {
  api = await Monaco.load();
  if (!host.value || diff) return;
  diff = api.editor.createDiffEditor(host.value, {
    automaticLayout: true,
    diffWordWrap: isWrapped ? "on" : "off",
    fixedOverflowWidgets: true,
    fontFamily: getComputedStyle(document.documentElement).getPropertyValue("--mono").trim() || undefined,
    fontSize: 12,
    glyphMargin: true,
    hideUnchangedRegions: { contextLineCount: 3, enabled: isCompact, minimumLineCount: 4, revealLineCount: 20 },
    ignoreTrimWhitespace: false,
    lineHeight: LINE_HEIGHT,
    lineNumbersMinChars: 3,
    minimap: { enabled: false },
    originalEditable: false,
    readOnly: !isEditable.value,
    renderGutterMenu: false,
    renderIndicators: false,
    renderMarginRevertIcon: false,
    renderOverviewRuler: false,
    renderSideBySide: true,
    renderSideBySideInlineBreakpoint: inlineBelow(blame),
    scrollbar: { alwaysConsumeMouseWheel: isFill },
    scrollBeyondLastLine: false,
    useInlineViewWhenSpaceIsLimited: true,
    wordWrap: isWrapped ? "on" : "off",
  });
  setModels();
  const sides = [diff.getOriginalEditor(), diff.getModifiedEditor()];
  sides[1]!.addCommand(api.KeyMod.CtrlCmd | api.KeyCode.KeyS, () => void save());
  picks = sides.map((editor, index) =>
    EditorPicks.attach({ api: api!, editor, onBox: (line) => emit("box", index === 0 ? "old" : "new", line) }),
  );
  pens = sides.map((editor, index) => {
    const side = index === 0 ? "old" : "new";
    return EditorNotes.attach({
      api: api!,
      editor,
      isTaken: (line) => !!picks[index]?.has(line),
      onNote: (at) => openNote(side, at),
      onOffer: (at) => offerNote(side, at),
    });
  });
  for (const editor of sides) {
    editor.onDidScrollChange(placeHunks);
    editor.onDidLayoutChange(placeHunks);
    editor.onDidContentSizeChange(() => {
      contentHeight.value = Math.max(...sides.map((one) => one.getContentHeight()));
      placeHunks();
    });
  }
  if (!isReadonly) asking.value = { api, editor: sides[1]! };
  diff.onDidUpdateDiff(() => {
    contentHeight.value = Math.max(...sides.map((one) => one.getContentHeight()));
    placeHunks();
  });
  blames = EditorBlame.attach({ api, editor: sides[1]!, onLine: (line) => emit("blame", line) });
  blames.paint(blame);
  paintNotes();
  paintPicks();
};

const reveal = (change: number): void => {
  const hunk = file.changes[change];
  if (!hunk) return;
  const hasNew = hunk.newEnd > hunk.newStart;
  const pane = editorOf(hasNew ? "new" : "old");
  pane?.revealLineInCenterIfOutsideViewport((hasNew ? hunk.newStart : hunk.oldStart) + 1);
};

defineExpose({ reveal });

const paintPicks = (): void => {
  picks[0]?.paint(marks?.old ?? { boxes: [], faint: [] });
  picks[1]?.paint(marks?.new ?? { boxes: [], faint: [] });
};

useIntersectionObserver(
  host,
  ([entry]) => {
    if (entry?.isIntersecting) isNear.value = true;
  },
  { rootMargin: "600px" },
);

onMounted(() => watch(isNear, (near) => near && void build(), { immediate: true }));
watch(() => [file.original, file.current], setModels);
watch(() => file.changes, placeHunks);
watch(
  () => [isCompact, isWrapped] as const,
  ([compact, wrapped]) =>
    diff?.updateOptions({
      diffWordWrap: wrapped ? "on" : "off",
      hideUnchangedRegions: { enabled: compact },
      wordWrap: wrapped ? "on" : "off",
    }),
);
watch(notes, paintNotes);
watch(
  () => blame,
  (next) => {
    blames?.paint(next);
    diff?.updateOptions({ renderSideBySideInlineBreakpoint: inlineBelow(next) });
  },
);
watch(
  () => marks,
  () => void nextTick(paintPicks),
  { deep: true },
);
watch(
  () => [file.original, file.current],
  () => void nextTick(paintPicks),
);
watch(isEditable, (editable) => diff?.updateOptions({ readOnly: !editable }));
watch(isDirty, (dirty) => {
  if (!isReadonly) review.isDirty.value = dirty;
});

onBeforeUnmount(() => {
  if (!isReadonly) review.isDirty.value = false;
  if (isDirty.value && models[1]) drafts.set(file.path, { base, text: models[1].getValue() });
  else if (!isReadonly) drafts.delete(file.path);
  for (const pen of pens) pen.dispose();
  for (const pick of picks) pick.dispose();
  blames?.dispose();
  diff?.dispose();
  for (const model of models) model.dispose();
});
</script>

<template>
  <div
    class="sbs"
    data-region="diff-side-by-side"
    :data-fill="isFill"
    :style="isFill ? {} : { height: `${contentHeight}px` }"
  >
    <div ref="host" class="host" />
    <ErrorLine v-if="saveFailure" class="save-failure" :text="saveFailure" />
    <SideQuestionZones v-if="asking" :api="asking.api" :editor="asking.editor" :place="shown" surface="review" />
    <div v-if="(!isReadonly || hasHunkSlot) && hunks.length" class="hunks" :style="{ left: `${seam}px` }">
      <div
        v-for="hunk in hunks"
        v-show="hunk.top > -LINE_HEIGHT && (isFill || hunk.top < contentHeight)"
        :key="hunk.change"
        class="hunk"
        :style="{ top: `${hunk.top}px` }"
      >
        <slot name="hunk" :change="hunk.change">
          <Tooltip label="Accept the hunk">
            <IconButton
              :disabled="isBusy || isDirty"
              icon="check"
              size="sm"
              label="Accept the hunk"
              @click="emit('hunk', hunk.change, true, $event)"
            />
          </Tooltip>
          <Tooltip label="Reject the hunk, then say why">
            <IconButton
              :disabled="isBusy || isDirty"
              icon="x"
              size="sm"
              label="Reject the hunk"
              @click="emit('hunk', hunk.change, false, $event)"
            />
          </Tooltip>
        </slot>
      </div>
    </div>
  </div>
</template>

<style scoped>
.sbs {
  @apply relative max-h-(--transcript-max-h) overflow-hidden bg-surface-raised;
}

.sbs[data-fill="true"] {
  @apply h-full max-h-none;
}

.host {
  @apply size-full;
}

/* A save is the diff's own action, so its failure lies across the diff's top until the next save. */
.save-failure {
  @apply absolute inset-x-0 top-0 z-2 border-b border-line bg-surface px-3 py-1.5;
}

/* Pinned to the seam between the panes, over the original's right edge where its scrollbar would be. */
.hunks {
  @apply pointer-events-none absolute inset-y-0 right-auto left-0 w-0;
}

.hunk {
  @apply pointer-events-auto absolute right-1 z-5 decision-pill;
}
</style>
