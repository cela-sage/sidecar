<script lang="ts" setup>
import { Button, ErrorLine, Tooltip } from "@cela/design";
// Armed from the button, comment mode is sticky and global, so a new document disarms it.
import type { FramedPage } from "~/composables/frame";
import type { FindTarget } from "~/stores/find";
import type { FrameHit, FrameMark, FramePending, FrameSelection } from "~/types/frame";
import type { ArtifactDetail, ArtifactMeta } from "~~/shared/types/artifact";
import type { DiffGap } from "~~/shared/types/version";
import { FileKind } from "~~/shared/utils/file";

type Stage = "live" | "reading" | "unreadable" | "version";

interface FrameHandle {
  clearPick: () => void;
  element: () => HTMLIFrameElement | undefined;
  find: FindTarget;
  page: FramedPage;
}

interface DocumentHandle {
  element: () => HTMLElement | undefined;
  refresh: () => Promise<void>;
  revert: () => boolean;
}

const { conversation, slug } = defineProps<{ conversation: string; slug: string }>();

const GAP: Record<DiffGap, string> = {
  "missing-content": "no version of this file was stored for this turn",
  skipped: "this file is not versioned — it was over the size budget",
  "store-failed": "the version store could not be read",
  "unknown-baseline": "what stood before this file was first touched could not be reconstructed",
  "unresolved-target": "there is no version of this file at the point being asked for",
};

const sc = useSidecar();
const chrome = useChrome();
const web = $web();
const sides = $sideQuestion();
const shown = useFaceShown();

const frame = ref<FrameHandle>();
const page = ref<DocumentHandle>();
const isUnmapped = ref(false);
const artifact = $artifact();
const marks = ref<FrameMark[]>([]);
const measured = ref(false);
const panel = ref<FrameSelection>();
const pendingEdits = ref<FramePending[]>([]);
const settleFailed = ref<Partial<Record<string, string>>>({});
const edition = ref(0);
const awaiting = ref(false);
const closedIds = new Set<string>();
const frameReady = ref(false);
const zoom = ref(1);
const comment = $comment();
const prompt = $prompt();

// The last page stays in sc.artifact until the next one lands, and none of it belongs to this slug.
const held = computed(() => (sc.artifact.value?.slug === slug ? sc.artifact.value : undefined));
// The list already holds the path, format and kind, so the frame stands before the read of the page answers.
const shell = computed<ArtifactMeta | undefined>(
  () => held.value ?? sc.catalogue.value.find((one) => one.slug === slug),
);
const path = computed(() => shell.value?.path);
// An escalation or a hire draws as its own card on the task, so it never pins a note in the margin too.
const threads = computed(() => (held.value?.threads ?? []).filter((thread) => !thread.ask));
const format = computed(() => shell.value?.format);
const isPage = computed(() => format.value === "html");
const markdown = computed(() => format.value === "md");
const isNotebook = computed(() => format.value === "ipynb");
const isCanvas = computed(() => format.value === "canvas");
const media = computed(() => (format.value === "media" && path.value ? FileKind.of(path.value) : undefined));
const versions = useReadVersions({ path, sessionKey: sc.sessionKey, diffable: markdown });
const live = computed(() => !versions.at.value);
const versionSrc = computed(() =>
  versions.at.value
    ? `/artifact/${slug}?session=${encodeURIComponent(conversation)}&turn=${versions.at.value}`
    : undefined,
);
const mediaSrc = computed(() => `/api/artifacts/${encodeURIComponent(slug)}/raw?v=${edition.value}`);
// A live .md is written in place, and a past version or one the editor cannot map keeps the read view.
const isWriting = computed(() => markdown.value && live.value && !isUnmapped.value);
const createdVersion = computed(() => versions.list.value.find((one) => one.turn === versions.at.value)?.created);
// A .md a turn created has nothing to diff against, so it keeps the full rendered view.
const showDiff = computed(() => markdown.value && !!versions.at.value && !createdVersion.value);

const stage = computed<Stage>(() => {
  if (!versions.at.value) return "live";
  if (showDiff.value) return versions.diffState.value ? "version" : "reading";
  const got = versions.content.value;
  if (!got) return "reading";
  return got.found ? "version" : "unreadable";
});

const gap = computed(() => {
  const got = versions.content.value;
  return got && !got.found ? GAP[got.reason] : "";
});

const anchor = useScrollAnchor({ frame: () => frame.value?.element(), marks: () => marks.value });
const notebook = useNotebook(() => (isNotebook.value ? slug : undefined));
const writtenFind = usePageFind(() => {
  const written = page.value?.element();
  return written ? [written] : [];
});
useBrowserKeys();
useFrameFind(() => (isWriting.value ? writtenFind : frame.value?.find));

const onMarks = (next: FrameMark[]): void => {
  marks.value = next;
  measured.value = true;
};

const toSelection = (hit: FrameHit): FrameSelection => {
  return {
    bottom: hit.top + hit.height,
    left: hit.left + hit.width / 2,
    mark: {
      height: hit.height,
      key: hit.key,
      label: hit.label,
      left: hit.left,
      text: hit.text,
      top: hit.top,
      width: hit.width,
    },
    path: hit.path,
    quote: hit.text,
    top: hit.top,
  };
};

const bump = (): void => {
  anchor.hold();
  frameReady.value = false;
  edition.value += 1;
};

const closeInline = (): void => {
  awaiting.value = false;
  panel.value = undefined;
  frame.value?.clearPick();
};

const takePending = (next: FramePending[]): void => {
  pendingEdits.value = next.filter((edit) => !closedIds.has(edit.id));
};

const onReady = (): void => {
  frameReady.value = true;
  anchor.restore();
  awaiting.value = pendingEdits.value.length > 0;
  if (isNotebook.value && live.value) notebook.attach(frame.value?.page);
};

// The change lands on the page and not in a message, so the pick's piece leaves the prompt.
const openInline = (): void => {
  const hit = chrome.comment.pick.value;
  if (!hit || !isPage.value) return;
  const waiting = prompt.blocks.find((one) => one.note?.mark === hit.key);
  if (waiting) prompt.unattach(waiting.id);
  panel.value = toSelection(hit);
};

const onApplied = (): void => {
  awaiting.value = true;
  bump();
};

const settle = async (action: "accept" | "revert", edit: FramePending): Promise<void> => {
  const at = sc.slug.value;
  if (!at) return;
  settleFailed.value = { ...settleFailed.value, [edit.id]: undefined };
  anchor.hold();
  frameReady.value = false;
  try {
    await $fetch(`/api/artifacts/${at}/edit`, {
      body: { action, id: edit.id, path: edit.path },
      method: "POST",
    });
    closedIds.add(edit.id);
    pendingEdits.value = pendingEdits.value.filter((row) => row.id !== edit.id);
    if (!pendingEdits.value.length) closeInline();
    bump();
  } catch (error) {
    anchor.drop();
    frameReady.value = true;
    settleFailed.value = { ...settleFailed.value, [edit.id]: failLine(error, "That change could not be settled") };
  }
};

const onDisk = async (): Promise<void> => {
  const got = await $fetch<ArtifactDetail>(`/api/artifacts/${slug}`).catch(() => undefined);
  if (got && sc.slug.value === slug) sc.artifact.value = got;
  if (isWriting.value) await page.value?.refresh();
  else if (live.value) bump();
};

useArtifactChanges(
  () => (held.value ? slug : undefined),
  () => void onDisk(),
);

watch(
  () => web.edition,
  () => {
    if (shown.value) bump();
  },
);

watch([() => chrome.comment.pick.value, live, isPage], ([hit, on, page]) => {
  if (shown.value) comment.isInlineArmed = Boolean(hit) && on && page;
});

watch(
  () => comment.isInlineAsk,
  (ask) => {
    if (!ask) return;
    comment.isInlineAsk = false;
    openInline();
  },
);

// Re-asserted after every pull, like the conversation key: the poll re-picks a slug whenever the held one is unknown.
watch(
  [() => conversation, () => slug, () => sc.sessions.value, shown],
  () => {
    if (!shown.value) return;
    sc.sessionKey.value = conversation;
    sc.slug.value = slug;
  },
  { immediate: true },
);

watch([() => sc.slug.value, () => versions.at.value], () => {
  marks.value = [];
  measured.value = false;
  panel.value = undefined;
  pendingEdits.value = [];
  awaiting.value = false;
  closedIds.clear();
  isUnmapped.value = false;
  zoom.value = 1;
  anchor.drop();
  chrome.comment.disarm();
});

watchEffect(() => {
  if (shown.value) artifact.isWriting = isWriting.value;
});

const onWin = (event: KeyboardEvent): void => {
  if (event.key !== "Escape" || !shown.value || event.defaultPrevented) return;
  if (isWriting.value && page.value?.revert()) return event.preventDefault();
  const [edit] = pendingEdits.value;
  if (!edit) return;
  event.preventDefault();
  void settle("revert", edit);
};

onMounted(() => {
  window.addEventListener("keydown", onWin);
});

watch(
  () => slug,
  (_, left) => sides.leave({ key: conversation, surface: "artifact", place: left }),
);

onScopeDispose(() => {
  window.removeEventListener("keydown", onWin);
  artifact.isWriting = false;
  comment.isInlineArmed = false;
  chrome.comment.disarm();
  sides.leave({ key: conversation, surface: "artifact", place: slug });
});
</script>

<template>
  <div class="page" data-region="artifact-view" :data-fill="!!media || isCanvas">
    <PreviewStage v-if="shell && media" v-model:zoom="zoom" data-region="artifact-page" :kind="media" :src="mediaSrc" />

    <CanvasSurface v-else-if="shell && isCanvas" :slug="slug" />

    <div v-else-if="sc.missing.value === slug && !held" class="blank">
      <p class="state">
        <b>{{ slug }}</b> could not be read from the artifacts directory.
      </p>
      <slot name="blank" />
    </div>

    <template v-else-if="shell">
      <ArtifactVersions
        v-model="versions.at.value"
        :baseline="versions.baseline.value"
        :head="versions.head.value"
        :list="versions.list.value"
        :listed="versions.listed.value"
        :reading="versions.reading.value"
        :skipped="versions.skipped.value"
        :slug="slug"
        :unreachable="versions.unreachable.value"
      />

      <NotebookBar v-if="isNotebook && live" :view="notebook" />

      <CommentLayer
        v-slot="{ canAsk, inset }"
        :live="live"
        :marks="marks"
        :ready="measured && !showDiff"
        :slug="slug"
        :threads="threads"
        @reload="bump"
      >
        <EditorDocument
          v-if="isWriting"
          :key="slug"
          ref="page"
          :can-ask="canAsk"
          :file="path"
          :slug="slug"
          @marks="onMarks"
          @unmapped="isUnmapped = true"
        />

        <ArtifactDiff
          v-else-if="showDiff && stage === 'version'"
          data-region="artifact-page"
          :path="path!"
          :state="versions.diffState.value!"
        />

        <ArtifactFrame
          v-else-if="stage === 'live' || stage === 'version'"
          ref="frame"
          data-region="artifact-page"
          :can-ask="canAsk"
          :can-edit="isPage"
          :edition="edition"
          :file="path"
          :inset="inset"
          :slug="slug"
          :src="versionSrc"
          :version="versions.at.value"
          @edit="openInline"
          @marks="onMarks"
          @pending="takePending"
          @ready="onReady"
        />

        <div v-if="stage === 'reading' || stage === 'unreadable'" class="gap" data-region="version-gap">
          <p v-if="stage === 'reading'" class="state">Reading turn {{ versions.at.value }}…</p>
          <template v-else>
            <p class="state">This version could not be read back. {{ gap }}.</p>
            <Button size="sm" @click="versions.at.value = undefined">Back to latest</Button>
          </template>
        </div>

        <ArtifactInline
          v-if="panel"
          :held="awaiting || pendingEdits.length > 0"
          :live="live"
          :selection="panel"
          :slug="slug"
          @applied="onApplied"
          @done="closeInline"
        />

        <div
          v-for="edit in pendingEdits"
          :key="edit.id"
          class="settle"
          data-region="inline-panel"
          :style="{ left: `${edit.left}px`, top: `${edit.top}px` }"
        >
          <Tooltip label="Keep the new text">
            <Button size="sm" variant="primary" @click="settle('accept', edit)">Accept</Button>
          </Tooltip>
          <Tooltip label="Restore the old text">
            <Button size="sm" variant="ghost" @click="settle('revert', edit)">Revert</Button>
          </Tooltip>
          <ErrorLine v-if="settleFailed[edit.id]" class="settle-failed" :text="settleFailed[edit.id] ?? ''" />
        </div>
      </CommentLayer>
    </template>

    <p v-else class="state opening">Reading the page…</p>
  </div>
</template>

<style scoped>
.page {
  @apply flex min-h-full w-full flex-col;
}

.page[data-fill="true"] {
  @apply h-full min-h-0;
}

/* Only the artifact runs to the edges; its chrome insets itself. */
.page > :deep([data-region="version-tabs"]) {
  @apply mx-auto w-full max-w-(--page-w) px-(--gutter);
}

.gap,
.blank {
  @apply mx-auto flex w-full max-w-(--page-w) flex-col items-center gap-3 px-7 py-10;
}

.state {
  @apply m-0 text-center ink-text-small text-ink-secondary;
}

.opening {
  @apply py-10;
}

.settle {
  @apply absolute z-28 inline-flex translate-x-2 -translate-y-1/2 items-center gap-1 rounded-full bg-surface-raised p-1 shadow-float [--ink-fill:var(--surface)];
}

/* The pill holds only its two presses, so a failed one hangs under it on the same raised surface. */
.settle-failed {
  @apply absolute top-full left-0 mt-1 w-72 rounded-md bg-surface-raised px-2.5 py-1.5 shadow-float;
}
</style>
