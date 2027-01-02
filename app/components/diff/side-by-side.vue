<script lang="ts" setup>
import { ErrorLine, IconButton, Tooltip, type IconName } from "@cela/design";
import { useIntersectionObserver } from "@vueuse/core";
import type * as MonacoApi from "monaco-editor";
import type { DiffPane } from "~/composables/diff";
import { EditorPicks, type PickMarks, type PickPress, type Picks } from "~/utils/editor/code/picks";
import { EditorBlame, type BlameMark, type Blames } from "~/utils/monaco/blame";
import type { ReviewFile } from "~~/shared/types/review";

type Side = "old" | "new";

const {
  file,
  conversation,
  isPlain = false,
  isCompact = true,
  isWrapped = true,
  isReadonly = false,
  isBusy = false,
  isFill = false,
  hasBoxes = false,
  line,
  marks = { new: { boxes: [], faint: [] }, old: { boxes: [], faint: [] } },
  blame = [],
} = defineProps<{
  file: ReviewFile;
  conversation?: string;
  isPlain?: boolean;
  isCompact?: boolean;
  isWrapped?: boolean;
  isReadonly?: boolean;
  isBusy?: boolean;
  isFill?: boolean;
  hasBoxes?: boolean;
  line?: number;
  marks?: { old: PickMarks; new: PickMarks };
  blame?: BlameMark[];
}>();

const emit = defineEmits<{
  blame: [line: number];
  box: [side: Side, press: PickPress];
  dirty: [isDirty: boolean];
  hunk: [change: number, isAccept: boolean, event: MouseEvent];
  point: [side: Side, line?: number];
}>();

defineSlots<{
  hunk?: (props: { change: number }) => unknown;
  over?: (
    props: Pick<DiffPane, "api"> & { editor: MonacoApi.editor.ICodeEditor; save?: () => Promise<void> },
  ) => unknown;
}>();

const hasHunkSlot = !!useSlots().hunk;

const READABLE_CHARS = 36;
const GUTTER_CHARS = 8;
const CHAR_EM = 0.6;
const ESTIMATE_MAX = 480;
const BOX_WIDTH = 24;
const DECISIONS: { icon: IconName; isAccept: boolean; label: string }[] = [
  { icon: "undo", isAccept: false, label: "Undo these lines" },
  { icon: "check", isAccept: true, label: "Keep these lines" },
];

const size = Monaco.SIZES[isPlain ? "body" : "small"];
const sidecar = $sidecar();
const host = useTemplateRef<HTMLElement>("host");
const isNear = ref(isFill);
const height = ref(Math.min(Math.max(file.original.length, file.current.length) * size.lineHeight + 8, ESTIMATE_MAX));
const pane = shallowRef<DiffPane>();
const isOneColumn = ref(false);
const text = useDiffText({
  conversation: () => conversation ?? sidecar.sessionKey,
  file: () => file,
  isReadonly: () => isReadonly,
  onDirty: (isNow) => emit("dirty", isNow),
});
const { failure, isDirty, isEditable } = text;
const path = (): string => file.path;
const oldNotes = useLineNotes({ isOriginal: true, path, surface: () => undefined });
const newNotes = useLineNotes({ path, surface: () => (isReadonly ? undefined : "review") });
let picks: Record<Side, Picks> | undefined;
let blames: Blames | undefined;

// Told before the editor is built, because Monaco never wraps the left side again once it began as one column.
const inlineBelow = (): number => {
  const chars = 2 * (GUTTER_CHARS + READABLE_CHARS) + (blame.length ? EditorBlame.EXTRA_CHARS : 0);
  return Math.ceil(chars * size.fontSize * CHAR_EM);
};

const paintPicks = (): void => {
  picks?.old.paint(marks.old);
  picks?.new.paint(marks.new);
};

const wrapOf = (): "off" | "on" => (isWrapped ? "on" : "off");

const build = async (): Promise<void> => {
  const monaco = await Monaco.load();
  if (!host.value || pane.value) return;
  const diff = monaco.editor.createDiffEditor(host.value, {
    ...Monaco.look(),
    ...size,
    diffWordWrap: wrapOf(),
    glyphMargin: !isPlain || hasBoxes,
    hideUnchangedRegions: { contextLineCount: 3, enabled: isCompact, minimumLineCount: 4, revealLineCount: 20 },
    ignoreTrimWhitespace: false,
    lineDecorationsWidth: hasBoxes ? BOX_WIDTH : undefined,
    originalEditable: false,
    readOnly: !isEditable.value,
    renderGutterMenu: false,
    renderIndicators: false,
    renderMarginRevertIcon: false,
    renderOverviewRuler: false,
    renderSideBySide: true,
    renderSideBySideInlineBreakpoint: inlineBelow(),
    scrollbar: { alwaysConsumeMouseWheel: isFill },
    useInlineViewWhenSpaceIsLimited: true,
    wordWrap: wrapOf(),
  });
  const built = { api: monaco, diff };
  text.open(built);
  const older = diff.getOriginalEditor();
  const newer = diff.getModifiedEditor();
  newer.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => void text.save());
  const picksOf = (side: Side): Picks =>
    EditorPicks.attach({
      api: monaco,
      editor: side === "old" ? older : newer,
      onBox: (press) => emit("box", side, { ...press, isPaired: isOneColumn.value }),
      onPoint: (line) => emit("point", side, line),
    });
  picks = { new: picksOf("new"), old: picksOf("old") };
  if (!isPlain) {
    oldNotes.attach({ api: monaco, editor: older, isTaken: picks.old.has });
    newNotes.attach({ api: monaco, editor: newer, isTaken: picks.new.has });
  }
  const measure = (): void => {
    height.value = Math.max(older.getContentHeight(), newer.getContentHeight());
  };
  const column = (): void => {
    isOneColumn.value = hasBoxes && !older.getLayoutInfo().glyphMarginWidth;
  };
  older.onDidLayoutChange(column);
  column();
  older.onDidContentSizeChange(measure);
  newer.onDidContentSizeChange(measure);
  diff.onDidUpdateDiff(measure);
  blames = EditorBlame.attach({ api: monaco, editor: newer, onLine: (line) => emit("blame", line) });
  blames.paint(blame);
  paintPicks();
  pane.value = built;
  if (!isPlain) return;
  const first = diff.onDidUpdateDiff(() => {
    first.dispose();
    if (line) Monaco.goTo(newer, { column: 1, lineNumber: line });
    else reveal(0);
  });
};

const reveal = (change: number): void => {
  const hunk = file.changes[change];
  if (!hunk) return;
  const hasNew = hunk.newEnd > hunk.newStart;
  const side = hasNew ? pane.value?.diff.getModifiedEditor() : pane.value?.diff.getOriginalEditor();
  side?.revealLineInCenterIfOutsideViewport((hasNew ? hunk.newStart : hunk.oldStart) + 1);
};

defineExpose({ reveal, save: text.save });

useIntersectionObserver(host, ([entry]) => (isNear.value ||= !!entry?.isIntersecting), { rootMargin: "600px" });

onMounted(() => watch(isNear, (near) => near && void build(), { immediate: true }));
watch([() => isCompact, () => isWrapped], () =>
  pane.value?.diff.updateOptions({
    diffWordWrap: wrapOf(),
    hideUnchangedRegions: { enabled: isCompact },
    wordWrap: wrapOf(),
  }),
);
watch(
  () => blame,
  (next) => {
    blames?.paint(next);
    pane.value?.diff.updateOptions({ renderSideBySideInlineBreakpoint: inlineBelow() });
  },
);
watch([() => marks, () => file.original, () => file.current], () => void nextTick(paintPicks));
watch(isEditable, (editable) => pane.value?.diff.updateOptions({ readOnly: !editable }));

onBeforeUnmount(() => {
  picks?.old.dispose();
  picks?.new.dispose();
  blames?.dispose();
  pane.value?.diff.dispose();
  text.dispose();
});
</script>

<template>
  <div class="sbs" data-region="diff-side-by-side" :data-fill="isFill" :style="isFill ? {} : { height: `${height}px` }">
    <div ref="host" class="host" />
    <ErrorLine v-if="failure" class="save-failure" :text="failure" />
    <template v-if="pane">
      <slot
        name="over"
        :api="pane.api"
        :editor="pane.diff.getModifiedEditor()"
        :save="isEditable ? text.save : undefined"
      />
      <SideQuestionZones
        v-if="!isReadonly && !isPlain"
        :api="pane.api"
        :editor="pane.diff.getModifiedEditor()"
        :place="homePath(file.path)"
        surface="review"
      />
      <DiffSeam
        v-if="!isPlain && (!isReadonly || hasHunkSlot)"
        v-slot="{ change }"
        :changes="file.changes"
        :diff="pane.diff"
        :height="isFill ? undefined : height"
      >
        <slot name="hunk" :change="change">
          <Tooltip v-for="{ icon, isAccept, label } in DECISIONS" :key="label" :label="label">
            <IconButton
              :disabled="isBusy || isDirty"
              :icon="icon"
              :label="label"
              size="sm"
              @click="emit('hunk', change, isAccept, $event)"
            />
          </Tooltip>
        </slot>
      </DiffSeam>
      <DiffGone
        v-if="isOneColumn"
        :boxes="marks.old.boxes"
        :changes="file.changes"
        :diff="pane.diff"
        @box="emit('box', 'old', $event)"
      />
    </template>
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

.save-failure {
  @apply absolute inset-x-0 top-0 z-2 border-b border-line bg-surface px-3 py-1.5;
}
</style>
