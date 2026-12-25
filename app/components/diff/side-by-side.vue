<script lang="ts" setup>
import { ErrorLine, IconButton, Tooltip, type IconName } from "@cela/design";
import { useIntersectionObserver } from "@vueuse/core";
import type { DiffPane } from "~/composables/diff";
import { EditorPicks, type PickMarks, type Picks } from "~/utils/editor/code/picks";
import { EditorBlame, type BlameMark, type Blames } from "~/utils/monaco/blame";
import type { ReviewFile } from "~~/shared/types/review";

type Side = "old" | "new";

const {
  file,
  isCompact = true,
  isWrapped = true,
  isReadonly = false,
  isBusy = false,
  isFill = false,
  marks = { new: { boxes: [], faint: [] }, old: { boxes: [], faint: [] } },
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
const DECISIONS: { icon: IconName; isAccept: boolean; label: string }[] = [
  { icon: "undo", isAccept: false, label: "Undo these lines" },
  { icon: "check", isAccept: true, label: "Keep these lines" },
];

const host = useTemplateRef<HTMLElement>("host");
// A turn can touch dozens of files, so a card builds its editor only once it scrolls near the view.
const isNear = ref(isFill);
const height = ref(Math.min(Math.max(file.original.length, file.current.length) * LINE_HEIGHT + 8, ESTIMATE_MAX));
const pane = shallowRef<DiffPane>();
const text = useDiffText({ file: () => file, isReadonly: () => isReadonly });
const { failure, isDirty, isEditable } = text;
const path = (): string => file.path;
const oldNotes = useLineNotes({ isOriginal: true, path, surface: () => undefined });
// History reads the same diff, and only Review's new side has a place to put the answer.
const newNotes = useLineNotes({ path, surface: () => (isReadonly ? undefined : "review") });
let picks: Record<Side, Picks> | undefined;
let blames: Blames | undefined;

// Two sides each keep a line a person reads, or the diff draws as one column, and Blame's column counts against its side.
const inlineBelow = ({ api: monaco, diff }: DiffPane): number => {
  const font = diff.getModifiedEditor().getOption(monaco.editor.EditorOption.fontInfo);
  const char = font.typicalHalfwidthCharacterWidth || 7.2;
  return Math.ceil((2 * (GUTTER_CHARS + READABLE_CHARS) + (blame.length ? EditorBlame.EXTRA_CHARS : 0)) * char);
};

const paintPicks = (): void => {
  picks?.old.paint(marks.old);
  picks?.new.paint(marks.new);
};

const wrapOf = (): "off" | "on" => (isWrapped ? "on" : "off");

// A card inside History's scrolling list hands the wheel back once its own lines run out.
const build = async (): Promise<void> => {
  const monaco = await Monaco.load();
  if (!host.value || pane.value) return;
  const diff = monaco.editor.createDiffEditor(host.value, {
    ...Monaco.look(),
    diffWordWrap: wrapOf(),
    fontSize: 12,
    glyphMargin: true,
    hideUnchangedRegions: { contextLineCount: 3, enabled: isCompact, minimumLineCount: 4, revealLineCount: 20 },
    ignoreTrimWhitespace: false,
    lineHeight: LINE_HEIGHT,
    originalEditable: false,
    readOnly: !isEditable.value,
    renderGutterMenu: false,
    renderIndicators: false,
    renderMarginRevertIcon: false,
    renderOverviewRuler: false,
    renderSideBySide: true,
    scrollbar: { alwaysConsumeMouseWheel: isFill },
    useInlineViewWhenSpaceIsLimited: true,
    wordWrap: wrapOf(),
  });
  const built = { api: monaco, diff };
  diff.updateOptions({ renderSideBySideInlineBreakpoint: inlineBelow(built) });
  text.open(built);
  const older = diff.getOriginalEditor();
  const newer = diff.getModifiedEditor();
  newer.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyS, () => void text.save());
  const picksOf = (side: Side): Picks =>
    EditorPicks.attach({
      api: monaco,
      editor: side === "old" ? older : newer,
      onBox: (line) => emit("box", side, line),
    });
  picks = { new: picksOf("new"), old: picksOf("old") };
  oldNotes.attach({ api: monaco, editor: older, isTaken: picks.old.has });
  newNotes.attach({ api: monaco, editor: newer, isTaken: picks.new.has });
  const measure = (): void => {
    height.value = Math.max(older.getContentHeight(), newer.getContentHeight());
  };
  older.onDidContentSizeChange(measure);
  newer.onDidContentSizeChange(measure);
  diff.onDidUpdateDiff(measure);
  blames = EditorBlame.attach({ api: monaco, editor: newer, onLine: (line) => emit("blame", line) });
  blames.paint(blame);
  paintPicks();
  pane.value = built;
};

const reveal = (change: number): void => {
  const hunk = file.changes[change];
  if (!hunk) return;
  const hasNew = hunk.newEnd > hunk.newStart;
  const side = hasNew ? pane.value?.diff.getModifiedEditor() : pane.value?.diff.getOriginalEditor();
  side?.revealLineInCenterIfOutsideViewport((hasNew ? hunk.newStart : hunk.oldStart) + 1);
};

defineExpose({ reveal });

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
    if (pane.value) pane.value.diff.updateOptions({ renderSideBySideInlineBreakpoint: inlineBelow(pane.value) });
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
      <SideQuestionZones
        v-if="!isReadonly"
        :api="pane.api"
        :editor="pane.diff.getModifiedEditor()"
        :place="homePath(file.path)"
        surface="review"
      />
      <DiffSeam
        v-if="!isReadonly || hasHunkSlot"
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

/* A save is the diff's own action, so its failure lies across the diff's top until the next save. */
.save-failure {
  @apply absolute inset-x-0 top-0 z-2 border-b border-line bg-surface px-3 py-1.5;
}
</style>
