<script lang="ts" setup>
import { IconButton, Menu, Tooltip, type MenuEntry } from "@cela/design";
import type { ArtifactKind } from "~~/shared/types/artifact";

const { conversation, kind, listName, path, slug } = defineProps<{
  conversation?: string;
  kind?: ArtifactKind;
  listName?: string;
  path?: string;
  slug?: string;
}>();

const LIST: Partial<Record<Face, string>> = { artifacts: "Artifacts", files: "Files" };

const sc = useSidecar();
const chrome = useChrome();
const artifact = $artifact();
const find = $find();
const copy = useCopy();
const slot = useTemplateRef<HTMLElement>("slot");
const preview = useTemplateRef<HTMLElement>("preview");
const { isExpanded, isGrown } = useSheetFullscreen({
  conversation: () => conversation,
  path: () => path,
  preview,
  slot,
});
const outside = useArtifactAddress({ focus: () => undefined, slug: () => slug ?? "" });
const hasBar = computed(() => !!(path && slug && conversation));
const isWeb = computed(() => kind === "web");
const list = computed(() => listName ?? LIST[chrome.view.current.value ?? "artifacts"] ?? "Artifacts");
const meta = computed(() => (slug ? sc.catalogue.value.find((one) => one.slug === slug) : undefined));
const title = computed(() => {
  if (meta.value?.title) return meta.value.title;
  if (slug) return deslug(slug);
  return path ? basename(path) : "";
});
const format = computed(() => meta.value?.format);

const more = computed((): MenuEntry[] => [
  { id: "out", label: isWeb.value ? "Open in the browser" : "Open in its own app" },
  { id: "copy", label: isWeb.value ? "Copy its link" : "Copy its path" },
  { id: "list", label: `${artifact.isListed ? "Hide" : "Show"} ${list.value}` },
  { separator: true },
  { id: "full", kbd: "F", label: "Fullscreen" },
]);

const ACTIONS: Record<string, () => void> = {
  copy: () => void copy(isWeb.value ? outside.address.value : (path ?? "")),
  full: () => (artifact.isFull = true),
  list: () => (artifact.isListed = !artifact.isListed),
  out: () => void outside.openOut(),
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
        v-if="isExpanded || hasBar"
        class="head"
        :data-bare="!hasBar"
        :data-grown="isGrown"
        :data-quiet="artifact.isTyping && artifact.isWriting"
        :data-region="isGrown ? 'full-island' : 'sheet-bar'"
      >
        <div class="lead">
          <slot name="lead">
            <span class="name">{{ title }}</span>
          </slot>
        </div>
        <ArtifactAddress v-if="slug && conversation && (isWeb || find.isOpen)" class="address" :slug="slug" />
        <span v-if="hasBar && !isGrown" class="actions">
          <WebElsewhere v-if="isWeb" />
          <ChromeCommentToggle shape="inset" />
          <Menu
            align="end"
            aria-label="Open, copy and fullscreen"
            :items="more"
            size="sm"
            variant="ghost"
            @select="(id) => ACTIONS[id]?.()"
          />
          <slot name="end" />
        </span>
        <span v-if="isGrown" class="actions grown">
          <ChromeCommentToggle v-if="hasBar" shape="inset" />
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
      <div v-if="path && slug && conversation" class="read" :data-format="format" :data-kind="kind">
        <WebReader v-if="kind === 'web'" :conversation="conversation" :slug="slug" />
        <ArtifactReader v-else :conversation="conversation" :slug="slug" />
      </div>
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

.head {
  @apply relative flex h-15 flex-none items-center gap-1 pr-3 pl-3.5 whitespace-nowrap transition-opacity duration-quick ease-out motion-reduce:transition-none;
}

.head[data-quiet="true"] {
  @apply pointer-events-none opacity-0;
}

.preview[data-expanded="true"] .head {
  @apply z-30;
}

.lead {
  @apply flex min-w-0 flex-1 items-center;
}

.name {
  @apply min-w-0 truncate px-2.5 ink-text-small font-medium;
}

.address {
  @apply max-w-120 min-w-0 flex-1;
}

.actions {
  @apply flex flex-none items-center gap-1;
}

.grown {
  @apply rounded-full bg-surface-raised p-1 shadow-float;
}

/* The reader sizes its frame to the page, so this pane owns the scroll. */
.read {
  @apply mx-3 mb-3 min-h-0 flex-1 overflow-y-auto rounded-lg bg-canvas px-0 pt-4 pb-(--float-clear);
}

.preview[data-expanded="true"] .read {
  @apply m-0 rounded-none;
}

/* A live page scrolls itself and runs to the sheet's edges, with its notes over it. */
.read[data-kind="web"] {
  @apply flex overflow-hidden p-0;
}

/* A file brings its own bar and scrolls itself, so the sheet only lends it the room. */
.read[data-kind="files"],
.read[data-format="media"] {
  @apply flex flex-col overflow-hidden p-0;
}

.read[data-kind="files"] {
  @apply m-0 rounded-none bg-transparent;
}
</style>
