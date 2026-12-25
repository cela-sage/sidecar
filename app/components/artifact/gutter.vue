<script lang="ts" setup>
import { Chip, Tooltip } from "@cela/design";
import { useElementSize } from "@vueuse/core";
import type { ComponentPublicInstance } from "vue";
import type { ReviewThread } from "~~/shared/types/artifact";
import type { FrameAnchor, FrameMark, NotesPlace } from "~/types/frame";
import type { Pin } from "~/utils/comment";

const {
  anchors = [],
  live = true,
  marks = [],
  notices = {},
  place = "over",
  side = "left",
  slug,
  threads,
} = defineProps<{
  anchors?: FrameAnchor[];
  live?: boolean;
  marks?: FrameMark[];
  notices?: Record<string, string>;
  place?: NotesPlace;
  side?: "left" | "right";
  slug?: string;
  threads: ReviewThread[];
}>();

const emit = defineEmits<{ notes: [count: number] }>();

const CLEAR = 8;
const TETHER = 56;
const LINE = 12;

const sidecar = $sidecar();
const sides = $sideQuestion();
const root = useTemplateRef<ComponentPublicInstance>("root");
const { width } = useElementSize(root);

const placed = computed(() => anchorThreads({ anchors, marks, threads }));

const markOf = (item: { block?: string; mark?: string; quote?: string }): FrameMark | undefined => {
  return (
    marks.find((mark) => item.mark && mark.key === item.mark && (!item.block || mark.text === item.block)) ??
    marks.find((mark) => item.block && mark.text === item.block) ??
    marks.find((mark) => item.quote && mark.text.includes(item.quote))
  );
};

const asked = computed(() =>
  sides.at({ key: sidecar.sessionKey, surface: "artifact", place: slug ?? "" }).map((thread) => {
    const mark = markOf(thread.anchor);
    return { mark, thread, top: mark?.top ?? thread.anchor.top ?? 0 };
  }),
);

const pageCards = computed(() => {
  const out: { mark?: FrameMark; top: number; thread: (typeof threads)[number] }[] = [];
  for (const pin of placed.value.pins) {
    const mark = marks.find((one) => one.key === pin.key) ?? marks.find((one) => one.top === pin.top);
    for (const thread of pin.threads) {
      if (thread.status === "resolved") continue;
      out.push({ mark, top: pin.top, thread });
    }
  }
  return out;
});

const isFloating = computed(() => place === "float");

const heights = ref<Partial<Record<string, number>>>({});

const tops = computed(() =>
  stackNotes(
    [...pageCards.value, ...asked.value].map(({ thread, top }) => ({
      height: heights.value[thread.id] ?? 0,
      id: thread.id,
      top,
    })),
  ),
);

const perchOf = ({
  mark,
  thread,
  top,
}: {
  mark?: FrameMark;
  thread: { id: string };
  top: number;
}): Record<string, string> => {
  if (!isFloating.value || !mark) return { top: `${tops.value.get(thread.id) ?? top}px` };
  const from = mark.left + mark.width + CLEAR;
  const left = Math.min(from + TETHER, width.value - tokenPx("--notes-w") - tokenPx("--gutter"));
  const line = mark.top + LINE;
  const at = Math.max(line - TETHER, Math.min(CLEAR, line - LINE));
  return {
    "--tether": `${Math.max(0, left - from)}px`,
    "--tether-y": `${line - at}px`,
    left: `${left}px`,
    top: `${at}px`,
  };
};

// Threads the rewrite left behind still have to be reachable, so they collect under one chip.
const adrift = computed<Pin | undefined>(() => {
  const loose = placed.value.orphans.filter((thread) => thread.status !== "resolved");
  if (!loose.length) return undefined;
  return {
    key: "adrift",
    label: "",
    resolved: false,
    state: "label",
    threads: loose,
    top: 0,
    weak: false,
  };
});

const away = computed(() => (side === "right" ? "left" : "right"));

// The page sizes its notes column off this, so an empty one costs no width at all.
watchEffect(() => emit("notes", pageCards.value.length + asked.value.length + (adrift.value ? 1 : 0)));
</script>

<template>
  <TransitionGroup
    ref="root"
    tag="div"
    name="note"
    class="gutter"
    data-region="gutter-markers"
    :data-place="place"
    :data-side="side"
  >
    <CommentPerch
      v-for="row in pageCards"
      :key="`thread:${row.thread.id}`"
      class="perch perch-note"
      :style="perchOf(row)"
      :tethered="isFloating && !!row.mark"
      @height="heights[row.thread.id] = $event"
    >
      <ArtifactNote :live="live" :notice="notices[row.thread.id]" :slug="slug ?? ''" :thread="row.thread" />
    </CommentPerch>

    <div v-if="adrift" key="adrift" class="perch perch-foot">
      <Popover :placement="away" width="w-95">
        <template #trigger="{ open }">
          <Tooltip :label="`${plural(adrift.threads.length, 'note')} whose text is gone from this version`">
            <Chip :aria-expanded="open" caret class="loose" label="Adrift" :value="String(adrift.threads.length)" />
          </Tooltip>
        </template>

        <template #default="{ close }">
          <ArtifactThread adrift :pin="adrift" :slug="slug ?? ''" @close="close" />
        </template>
      </Popover>
    </div>

    <CommentPerch
      v-for="row in asked"
      :key="`ask:${row.thread.id}`"
      class="perch perch-ask"
      :style="perchOf(row)"
      :tethered="isFloating && !!row.mark"
      @height="heights[row.thread.id] = $event"
    >
      <SideQuestionCard source="prose" :thread="row.thread" />
    </CommentPerch>
  </TransitionGroup>
</template>

<style scoped>
/* Laid over the page's inline end, whose content the frame pads clear, so between notes the page stays reachable. */
.gutter {
  @apply pointer-events-none relative h-full overflow-visible;
}

.perch {
  @apply pointer-events-auto absolute right-0 left-0;
}

.perch-foot {
  @apply bottom-4;
}

.gutter[data-place="float"] .perch {
  @apply right-auto w-(--notes-w);
}

.gutter[data-place="float"] .perch-foot {
  @apply right-(--gutter) left-auto w-auto;
}

.perch-note {
  @apply z-4;
}

.perch-ask {
  @apply z-5;
}

/* A saved note lands beside its line; perches are absolute, so a leaving one shifts nothing. */
.note-enter-active {
  @apply transition duration-base ease-out;
}

.note-enter-from {
  @apply translate-y-2 opacity-0;
}

.note-leave-active {
  @apply transition duration-quick ease-out;
}

.note-leave-to {
  @apply scale-96 opacity-0;
}

.loose {
  @apply whitespace-nowrap;
}
</style>
