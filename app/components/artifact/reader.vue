<script lang="ts" setup>
import { useEventListener } from "@vueuse/core";
import type { FramedPage } from "~/composables/frame";
import type { FindTarget } from "~/stores/find";
import type { FrameMark } from "~/types/frame";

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

const sidecar = $sidecar();
const web = $web();
const sides = $sideQuestion();
const artifact = $artifact();
const comment = $comment();
const isShown = useFaceShown();
const { run: readArtifact } = useAction(api.artifact.read);

const frame = ref<FrameHandle>();
const page = ref<DocumentHandle>();
const isUnmapped = ref(false);
const marks = ref<FrameMark[]>([]);
const isMeasured = ref(false);
const edition = ref(0);
const zoom = ref(1);

const { format, held, media, meta, path, threads } = useShownArtifact(() => slug);
const isPage = computed(() => format.value === "html");
const isMarkdown = computed(() => format.value === "md");
const isNotebook = computed(() => format.value === "ipynb");

const versions = useReadVersions({ path, sessionKey: toRef(sidecar, "sessionKey"), diffable: isMarkdown });
const turn = computed(() => versions.at.value);
const isLive = computed(() => !turn.value);
const versionSrc = computed(() =>
  turn.value ? `/artifact/${slug}?session=${encodeURIComponent(conversation)}&turn=${turn.value}` : undefined,
);
const mediaSrc = computed(() => `/api/artifacts/${encodeURIComponent(slug)}/raw?v=${edition.value}`);
// A live .md is written in place, and a past version or one the editor cannot map keeps the read view.
const isWriting = computed(() => isMarkdown.value && isLive.value && !isUnmapped.value);
// A .md a turn created has nothing to diff against, so it keeps the full rendered view.
const isDiff = computed(
  () => isMarkdown.value && !isLive.value && !versions.list.value.find((one) => one.turn === turn.value)?.created,
);
const diff = computed(() => (isDiff.value ? versions.diffState.value : undefined));
const gap = computed(() => {
  const got = versions.content.value;
  return !isDiff.value && got && !got.found ? got.reason : undefined;
});
const isFramed = computed(() => isLive.value || (!isDiff.value && !!versions.content.value?.found));

const anchor = useScrollAnchor({ frame: () => frame.value?.element(), marks: () => marks.value });
const notebook = useNotebook(() => (isNotebook.value ? slug : undefined));
const writtenFind = usePageFind(() => {
  const written = page.value?.element();
  return written ? [written] : [];
});
useBrowserKeys();
useFrameFind(() => (isWriting.value ? writtenFind : frame.value?.find));

const reload = (): void => {
  anchor.hold();
  edition.value += 1;
};

const inline = useInlineEdits({
  anchor,
  clearPick: () => frame.value?.clearPick(),
  isLive: () => isLive.value,
  isPage: () => isPage.value,
  isShown: () => isShown.value,
  reload,
});

const onMarks = (next: FrameMark[]): void => {
  marks.value = next;
  isMeasured.value = true;
};

const onReady = (): void => {
  anchor.restore();
  inline.landed();
  if (isNotebook.value && isLive.value) notebook.attach(frame.value?.page);
};

const onDisk = async (): Promise<void> => {
  const got = await readArtifact(slug).catch(() => undefined);
  if (got && sidecar.slug === slug) sidecar.artifact = got;
  if (isWriting.value) await page.value?.refresh();
  else if (isLive.value) reload();
};

useArtifactChanges(
  () => (held.value ? slug : undefined),
  () => void onDisk(),
);

watch(
  () => web.edition,
  () => {
    if (isShown.value) reload();
  },
);

// Re-asserted after every pull, like the conversation key: the poll re-picks a slug whenever the held one is unknown.
watch(
  [() => conversation, () => slug, () => sidecar.sessions, isShown],
  () => {
    if (!isShown.value) return;
    sidecar.sessionKey = conversation;
    sidecar.slug = slug;
  },
  { immediate: true },
);

// Armed from the button, comment mode is sticky and global, so a new document disarms it.
watch([() => sidecar.slug, turn], () => {
  marks.value = [];
  isMeasured.value = false;
  isUnmapped.value = false;
  zoom.value = 1;
  inline.reset();
  anchor.drop();
  comment.disarm();
});

watchEffect(() => {
  if (isShown.value) artifact.isWriting = isWriting.value;
});

// Heard from the mount on, so the app's own Escape comes first and puts the picker away before a second one reverts.
const onEscape = (event: KeyboardEvent): void => {
  if (event.key !== "Escape" || !isShown.value || event.defaultPrevented) return;
  if (isWriting.value && page.value?.revert()) return event.preventDefault();
  const [edit] = inline.pending.value;
  if (!edit) return;
  event.preventDefault();
  void inline.settle("revert", edit);
};

onMounted(() => useEventListener("keydown", onEscape));

watch(
  () => slug,
  (_, left) => sides.leave({ key: conversation, surface: "artifact", place: left }),
);

onScopeDispose(() => {
  artifact.isWriting = false;
  comment.disarm();
  sides.leave({ key: conversation, surface: "artifact", place: slug });
});
</script>

<template>
  <div class="page" data-region="artifact-view" :data-media="!!media">
    <PreviewStage v-if="meta && media" v-model:zoom="zoom" data-region="artifact-page" :kind="media" :src="mediaSrc" />

    <div v-else-if="sidecar.missing === slug && !held" class="blank">
      <p class="state">
        <b>{{ slug }}</b>
        could not be read from the artifacts directory.
      </p>
      <slot name="blank" />
    </div>

    <template v-else-if="meta">
      <ArtifactVersions
        v-model="versions.at.value"
        :baseline="versions.baseline.value"
        :head="versions.head.value"
        :list="versions.list.value"
        :reading="versions.reading.value"
        :skipped="versions.skipped.value"
        :slug="slug"
        :unreachable="versions.unreachable.value"
      />

      <NotebookBar v-if="isNotebook && isLive" :view="notebook" />

      <CommentLayer
        v-slot="{ canAsk, inset }"
        :live="isLive"
        :marks="marks"
        :ready="isMeasured && !isDiff"
        :slug="slug"
        :threads="threads"
      >
        <EditorDocument
          v-if="isWriting"
          :key="slug"
          ref="page"
          :can-ask="canAsk"
          :file="path"
          :inset="inset"
          :slug="slug"
          @marks="onMarks"
          @unmapped="isUnmapped = true"
        />

        <ArtifactDiff v-else-if="diff" data-region="artifact-page" :path="path!" :state="diff" />

        <ArtifactFrame
          v-else-if="isFramed"
          ref="frame"
          data-region="artifact-page"
          :can-ask="canAsk"
          :can-edit="isPage"
          :edition="edition"
          :file="path"
          :inset="inset"
          :slug="slug"
          :src="versionSrc"
          :version="turn"
          @edit="inline.open"
          @marks="onMarks"
          @pending="inline.take"
          @ready="onReady"
        />

        <ArtifactGap v-else :turn="turn" :why="gap" @latest="versions.at.value = undefined" />

        <ArtifactInlineAsk
          v-if="inline.selection.value"
          :held="inline.isHeld.value"
          :live="isLive"
          :selection="inline.selection.value"
          :slug="slug"
          @applied="inline.applied"
          @done="inline.close"
        />

        <ArtifactInlineSettle
          v-for="edit in inline.pending.value"
          :key="edit.id"
          :edit="edit"
          :failure="inline.failures.value[edit.id]"
          @accept="inline.settle('accept', edit)"
          @revert="inline.settle('revert', edit)"
        />
      </CommentLayer>
    </template>

    <p v-else class="state opening">Reading the page…</p>
  </div>
</template>

<style scoped>
.page {
  @apply flex min-h-full w-full flex-col;
}

.page[data-media="true"] {
  @apply h-full min-h-0;
}

/* Only the artifact runs to the edges; its chrome insets itself. */
.page > :deep([data-region="version-tabs"]) {
  @apply mx-auto w-full max-w-(--page-w) px-(--gutter);
}

.blank {
  @apply mx-auto flex w-full max-w-(--page-w) flex-col items-center gap-3 px-7 py-10;
}

.state {
  @apply m-0 text-center ink-text-small text-ink-secondary;
}

.opening {
  @apply py-10;
}
</style>
