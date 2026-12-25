<script lang="ts" setup>
import { Button, IconButton, MenuItem, MenuList, MenuSeparator, Popover, Tooltip } from "@cela/design";
import { useEventListener } from "@vueuse/core";

const sidecar = $sidecar();
const comment = $comment();
const shown = useFaceShown();
const review = $review();
const { preview } = $saved();
const { draft } = $composer();
const talker = useTalker(() => sidecar.sessionKey);
const zoom = ref(1);

const row = computed(() => review.row);
const file = computed(() => (review.file?.path === row.value?.path ? review.file : undefined));
const note = computed(() => (review.note?.where === "page" ? review.note : undefined));
const isHeld = computed(() => review.isActing || review.isWorking);

const kind = computed(() => (row.value ? Preview.kindOf(row.value.path) : undefined));
const isPreviewing = computed(() => !!kind.value && preview.inReview);
// Each side's address carries its content id, so a frame reloads only when that side really changed.
const sides = computed(() => {
  const conversation = sidecar.sessionKey;
  if (!file.value || !conversation) return undefined;
  const { blob, hash, isDeleted, isNew, path } = file.value;
  return {
    before: isNew
      ? { empty: "Nothing to draw, the file did not exist yet." }
      : { src: Preview.srcOf({ conversation, isOriginal: true, path, version: blob }) },
    after: isDeleted
      ? { empty: "Nothing to draw, the file is gone from disk." }
      : { src: Preview.srcOf({ conversation, path, version: hash }) },
  };
});

watch(
  () => row.value?.path,
  () => {
    zoom.value = 1;
  },
);

const empty = computed(() => {
  if (!sidecar.sessionKey) return "No conversation is selected";
  if (!review.snapshot) return "Reading the changes";
  return review.undone.length ? "Nothing left to review" : `${talker.value.name} changed nothing you haven't kept`;
});

const heads = computed(() => ({
  before: row.value?.isNew ? "Did not exist" : `Before ${talker.value.name}`,
  now: row.value?.isDeleted ? "Deleted" : "Now",
}));

const noteFile = (): void => {
  if (!row.value) return;
  const { path } = row.value;
  comment.take({ kind: "file", label: basename(path), tell: `About ${homePath(path)}:` });
};

const looks = computed(() => [
  { is: review.isCompact, label: "Hide unchanged lines", turn: () => (review.isCompact = !review.isCompact) },
  { is: review.isWrapped, label: "Wrap long lines", turn: () => (review.isWrapped = !review.isWrapped) },
  ...(kind.value
    ? [{ is: preview.inReview, label: "Draw both sides", turn: () => (preview.inReview = !preview.inReview) }]
    : []),
  ...(isPreviewing.value && kind.value && Preview.isZoomable(kind.value)
    ? [{ is: preview.isSynced, label: "Scroll both together", turn: () => (preview.isSynced = !preview.isSynced) }]
    : []),
  {
    is: review.isOwnShown,
    label: "Claude Code's own files",
    turn: () => (review.isOwnShown = !review.isOwnShown),
  },
]);

const travels = computed(() => {
  const { back, forward } = review.snapshot ?? {};
  return [
    ...(back ? [{ way: "back" as const, kbd: "⌘Z", label: Review.travel.back(back) }] : []),
    ...(forward ? [{ way: "forward" as const, kbd: "⌘⇧Z", label: Review.travel.forward(forward) }] : []),
  ];
});

const travel = (way: "back" | "forward"): void => {
  if (!isHeld.value && review.snapshot?.[way]) void review.act({ do: way }, "page");
};

const keepRead = (): void => {
  if (row.value && !isHeld.value && !review.isDirty) void review.keep([row.value.path], "page");
};

// The comment box, a side question and an unsaved edit keep these keys for their own words.
const isTyping = ({ target }: KeyboardEvent): boolean => {
  if (!(target instanceof Element)) return false;
  if (target.closest("[data-region='side-question']")) return true;
  if (target.closest("[data-region='conversation-prompt']")) return !draft.isEmpty;
  return !!target.closest("input, textarea, [contenteditable]") && !target.closest(".monaco-editor");
};

// Captured, so the diff's own editor never takes ⌘Z.
useEventListener(
  window,
  "keydown",
  (event: KeyboardEvent) => {
    const isKeep = event.key === "Enter";
    const isTravel = event.key.toLowerCase() === "z";
    if (!shown.value || !(event.metaKey || event.ctrlKey) || event.altKey || (!isKeep && !isTravel)) return;
    if (review.isDirty || isTyping(event)) return;
    event.preventDefault();
    event.stopPropagation();
    if (isKeep) keepRead();
    else travel(event.shiftKey ? "forward" : "back");
  },
  { capture: true },
);
</script>

<template>
  <section class="pane" data-region="review">
    <FaceActions>
      <Popover align="end">
        <template #trigger><IconButton icon="more" label="More" /></template>
        <template #default="{ close }">
          <MenuList label="More">
            <MenuItem v-for="one in looks" :key="one.label" :checked="one.is" @click="one.turn">
              {{ one.label }}
            </MenuItem>
            <MenuSeparator v-if="travels.length" />
            <MenuItem
              v-for="one in travels"
              :key="one.way"
              :disabled="isHeld"
              :kbd="one.kbd"
              @click="(travel(one.way), close())"
            >
              {{ one.label }}
            </MenuItem>
          </MenuList>
        </template>
      </Popover>
    </FaceActions>

    <template v-if="row">
      <header
        class="bar"
        data-cmt="file"
        :data-cmt-label="basename(row.path)"
        :data-cmt-tell="`About ${homePath(row.path)}:`"
        :data-cmt-excerpt="homePath(row.path)"
      >
        <ReviewNote v-if="note" :note="note" />
        <template v-else>
          <Tooltip class="title" :label="homePath(row.path)">
            <span class="path">
              <span class="name">{{ basename(row.path) }}</span>
              <span class="folder">{{ review.folderOf(row.path) }}</span>
            </span>
          </Tooltip>
          <ReviewChurn class="churn" :added="row.added" :removed="row.removed" />
          <span class="steps">
            <Tooltip label="The file before">
              <IconButton
                :disabled="review.number <= 1"
                icon="chevronLeft"
                label="The file before"
                size="sm"
                @click="review.step(-1)"
              />
            </Tooltip>
            <span class="count">{{ review.number }} of {{ review.files.length }}</span>
            <Tooltip label="The next file">
              <IconButton
                :disabled="review.number >= review.files.length"
                icon="chevronRight"
                label="The next file"
                size="sm"
                @click="review.step(1)"
              />
            </Tooltip>
          </span>
          <Tooltip label="Comment on this file">
            <IconButton icon="message" label="Comment on this file" size="sm" @click="noteFile" />
          </Tooltip>
          <span v-if="review.isWorking" class="waits">{{ talker.name }} is still working</span>
          <template v-else>
            <Button :disabled="isHeld || review.isDirty" size="sm" variant="ghost" @click="review.undoRead()">
              Undo file
            </Button>
            <Button :disabled="isHeld || review.isDirty" kbd="⌘↵" size="sm" variant="primary" @click="keepRead">
              Keep file
            </Button>
          </template>
        </template>
      </header>

      <p v-if="row.mixedWith && !note" class="mixed">
        {{ Review.mixed(row.mixedWith) }}, so both show here. Undo takes back both.
      </p>

      <div class="heads" :data-preview="isPreviewing">
        <span>{{ heads.before }}</span>
        <span>{{ heads.now }}</span>
      </div>

      <div class="diff">
        <PreviewPair
          v-if="isPreviewing && kind && sides"
          :key="row.path"
          v-model:zoom="zoom"
          :after="sides.after"
          :before="sides.before"
          :is-synced="preview.isSynced"
          :kind="kind"
        />
        <DiffSideBySide
          v-else-if="file"
          :key="file.path"
          :file="file"
          is-fill
          :is-busy="isHeld"
          :is-compact="review.isCompact"
          :is-wrapped="review.isWrapped"
          @hunk="review.decideHunk"
        />
      </div>
    </template>
    <p v-else class="state-pane" :class="{ 'ink-breathe': sidecar.sessionKey && !review.snapshot }">{{ empty }}</p>
  </section>
</template>

<style scoped>
.pane {
  @apply @container/review flex h-full min-h-0 flex-col overflow-hidden;
}

.bar {
  @apply flex h-13 flex-none items-center gap-2.5 border-b border-b-line pr-3 pl-3.5 ink-text-small;
}

.title {
  @apply min-w-0;
}

.path {
  @apply flex min-w-0 gap-2.5;
}

.name {
  @apply max-w-full flex-none truncate ink-text-small-strong;
}

.folder {
  @apply min-w-0 truncate text-ink-tertiary;
}

.steps {
  @apply ml-auto flex flex-none items-center text-ink-secondary tabular-nums;
}

.count,
.waits {
  @apply flex-none text-ink-secondary;
}

.mixed {
  @apply m-0 flex-none border-b border-b-line bg-surface-raised px-3.5 py-2 ink-text-small text-ink-secondary;
}

.heads {
  @apply grid flex-none grid-cols-2 border-b border-b-line bg-surface-raised py-1.25 pr-0 pl-13.5 mono-meta text-ink-tertiary normal-case;
}

/* The rendered sides have no line-number gutter, so each label starts at its own half. */
.heads[data-preview="true"] {
  @apply gap-x-px pl-0;
}

.heads[data-preview="true"] span {
  @apply pl-3.5;
}

/* The editor owns its scrolling, so this only gives it the pane's remaining height. */
.diff {
  @apply min-h-0 flex-1;
}

@container review (width < 32rem) {
  .folder,
  .churn {
    @apply hidden;
  }
}
</style>
