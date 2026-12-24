<script lang="ts" setup>
import { IconButton, Menu, Tooltip, type MenuEntry } from "@cela/design";
import type { ArtifactKind } from "~~/shared/types/artifact";

const { conversation, kind, path, slug } = defineProps<{
  conversation?: string;
  kind?: ArtifactKind;
  path?: string;
  slug?: string;
}>();

const sc = useSidecar();
const artifact = $artifact();
const find = $find();
const web = $web();
const copy = useCopy();
const slot = useTemplateRef<HTMLElement>("slot");
const preview = useTemplateRef<HTMLElement>("preview");
const actions = useTemplateRef<HTMLElement>("actions");
const { isExpanded, isGrown } = useSheetFullscreen({
  conversation: () => conversation,
  path: () => path,
  preview,
  slot,
});
const around = useFaceActions();
provide(
  FACE_ACTIONS,
  computed(() => (isGrown.value ? (actions.value ?? undefined) : around.value)),
);
const outside = useArtifactAddress({ focus: () => undefined, slug: () => slug ?? "" });
const isWeb = computed(() => kind === "web");
const meta = computed(() => (slug ? sc.catalogue.value.find((one) => one.slug === slug) : undefined));
const title = computed(() => {
  if (meta.value) return Artifacts.nameOf(meta.value);
  if (slug) return deslug(slug);
  return path ? basename(path) : "";
});
const format = computed(() => meta.value?.format);

const REMOVE: Partial<Record<ArtifactKind, true>> = { file: true, web: true };
const removeLabel = computed(() => {
  const count = meta.value?.threadCount ?? 0;
  if (!count) return "Remove it";
  return count === 1 ? "Remove it and its thread" : `Remove it and its ${count} threads`;
});

const more = computed((): MenuEntry[] => [
  { id: "out", label: isWeb.value ? "Open in the browser" : "Open in its own app" },
  { id: "copy", label: isWeb.value ? "Copy its link" : "Copy its path" },
  ...(kind && REMOVE[kind]
    ? [{ separator: true } as const, { danger: true, id: "remove", label: removeLabel.value }]
    : []),
]);

const ACTIONS: Record<string, () => void> = {
  copy: () => void copy(isWeb.value ? outside.address.value : (path ?? "")),
  out: () => void outside.openOut(),
  remove: () => meta.value && void web.drop(meta.value),
};
</script>

<template>
  <div ref="slot" class="slot">
    <section
      ref="preview"
      class="preview"
      data-region="artifact-sheet"
      data-surface="raised"
      :data-expanded="isExpanded"
      :data-grown="isGrown"
    >
      <header
        v-if="isExpanded"
        class="head"
        :data-quiet="artifact.isTyping && artifact.isWriting"
        data-region="full-island"
      >
        <span class="name">{{ title }}</span>
        <div ref="actions" class="actions" />
        <span class="ends">
          <ChromeThemeToggle shape="inset" />
          <Tooltip kbd="esc" label="Exit fullscreen">
            <IconButton
              data-region="artifact-shrink"
              icon="minimize"
              label="Exit fullscreen"
              size="sm"
              @click="artifact.isFull = false"
            />
          </Tooltip>
        </span>
      </header>
      <template v-if="path && slug && conversation">
        <FaceActions>
          <ArtifactAddress v-if="isWeb || find.isOpen" class="address" :slug="slug" />
          <WebElsewhere v-if="isWeb" />
          <CommentToggle shape="inset" />
          <Menu
            align="end"
            aria-label="Open, copy or remove"
            :items="more"
            size="sm"
            variant="ghost"
            @select="(id) => ACTIONS[id]?.()"
          />
        </FaceActions>
        <div class="read" :data-format="format" :data-kind="kind">
          <WebReader v-if="isWeb" :conversation="conversation" :slug="slug" />
          <ArtifactReader v-else :conversation="conversation" :slug="slug" />
        </div>
      </template>
      <div v-else class="read" data-kind="files">
        <slot />
      </div>
      <ArtifactLinkStatus />
      <ComposerIsland v-if="isGrown" />
    </section>
  </div>
</template>

<style scoped>
/* The slot keeps the grid track while the sheet inside it grows out, and is where it shrinks back to. */
.slot {
  @apply flex min-h-0 min-w-0;
}

.preview {
  @apply relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-lg border border-line bg-surface;
}

/* Fixed, so it fills the window past the shell's max width; the header sits above the page, never over it. */
.preview[data-expanded="true"] {
  @apply fixed inset-0 z-10 rounded-none border-0 shadow-float;
}

/* On the grown flag, not the fixed one, so a shrink turns the sheet back into a card while it travels. */
.preview[data-grown="true"] {
  @apply bg-canvas;
}

/* The header sits over the page while the sheet fills the window, so it stands above what the page floats. */
.head {
  @apply relative z-30 flex h-15 flex-none items-center gap-1 pr-3 pl-3.5 whitespace-nowrap transition-opacity duration-quick ease-out motion-reduce:transition-none;
}

.head[data-quiet="true"] {
  @apply pointer-events-none opacity-0;
}

.name {
  @apply min-w-0 shrink truncate px-2.5 ink-text-small-strong;
}

.address {
  @apply w-0 max-w-120 min-w-26 flex-1;
}

.address:is([data-editing="true"], [data-finding="true"]) {
  @apply min-w-56;
}

.actions {
  @apply flex min-w-min flex-1 items-center justify-end gap-1;
}

.ends {
  @apply flex flex-none items-center gap-1;
}

/* The reader sizes its frame to the page, so this pane owns the scroll. */
.read {
  @apply min-h-0 flex-1 overflow-y-auto bg-canvas;
}

/* The prompt floats over a page that fills the window, so that page ends above it. */
.preview[data-grown="true"] .read {
  @apply pb-(--float-clear);
}

.read:has([data-region="version-tabs"]) {
  @apply pt-4;
}

/* A document is written on the pane itself, as a message is written in the chat. */
.read[data-format="md"] {
  @apply bg-transparent;
}

/* A live page scrolls itself and runs to the sheet's edges, with its notes over it. */
.preview .read[data-kind="web"] {
  @apply flex overflow-hidden p-0;
}

/* A file brings its own bar and scrolls itself, so the sheet only lends it the room. */
.preview .read[data-kind="files"],
.preview .read[data-format="media"] {
  @apply flex flex-col overflow-hidden p-0;
}

.read[data-kind="files"] {
  @apply bg-transparent;
}
</style>
