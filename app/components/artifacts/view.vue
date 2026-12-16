<script lang="ts" setup>
import { ErrorLine, IconButton, Tabs, Tooltip, type Tab } from "@cela/design";
import { isLocalPath } from "~~/lib/web/target";
import type { ArtifactMeta } from "~~/shared/types/artifact";

const sc = useSidecar();
const chrome = useChrome();
const follow = $follow();
const artifact = $artifact();
const selected = useConversationPick("ar:picks");

const shown = useFaceShown();

// Comment mode was armed against the page this face holds, which stays mounted out of sight.
watch(shown, (on) => {
  if (!on) chrome.comment.disarm();
});

const session = computed(() => sc.sessions.value.find((s) => s.key === sc.sessionKey.value));
// Never opened falls back to `updated`, so a fresh page lands on top instead of under older opened ones.
const lastTouched = ({ slug, updated }: ArtifactMeta): number =>
  artifact.openedAt[slug] ?? (updated ? Date.parse(updated) || 0 : 0);

const entries = computed(() =>
  Artifacts.listedBy({ catalogue: sc.catalogue.value, session: session.value }).sort(
    (a, b) => lastTouched(b) - lastTouched(a),
  ),
);
// Any page the catalogue holds opens here, since Claude Code can point at one this conversation never made.
const picked = computed(() => sc.catalogue.value.find((meta) => meta.slug === selected.value));

watch(
  entries,
  () => {
    if (!selected.value) selected.value = entries.value[0]?.slug;
  },
  { immediate: true },
);

watch(selected, (slug) => {
  if (slug) artifact.markOpened(slug);
});

// A link or Claude asked for the artifact already open, maybe on another page, which its record now names.
const showAgain = async (slug: string): Promise<void> => {
  const meta = sc.catalogue.value.find((one) => one.slug === slug);
  if (meta?.kind !== "web") return;
  const got = await $fetch<ArtifactMeta>(`/api/artifacts/${slug}`).catch(() => undefined);
  const at = web.page?.url;
  if (got?.url && selected.value === slug && (!at || Web.addressOf(got.url) !== Web.addressOf(at)))
    web.visit(new URL(got.url));
};

// A page made after the catalogue loaded is not in it yet, so the catalogue is read again before giving up.
watch(
  () => follow.opening,
  async (slug) => {
    if (!slug) return;
    const isKnown = (): boolean => sc.catalogue.value.some((meta) => meta.slug === slug);
    if (!isKnown()) sc.catalogue.value = await $fetch<ArtifactMeta[]>("/api/artifacts").catch(() => sc.catalogue.value);
    if (follow.opening !== slug) return;
    follow.opening = undefined;
    if (slug === selected.value) void showAgain(slug);
    if (isKnown()) selected.value = slug;
  },
  { immediate: true },
);

const web = $web();
const links = useLinks();
const address = ref("");
const refused = ref<string>();
const isFocused = ref(false);
const isOpening = ref(false);

const hostOf = (meta: ArtifactMeta): string => (meta.url ? new URL(meta.url).host : "");
const nameOf = (meta: ArtifactMeta): string => meta.title || deslug(meta.slug);

const TAB_LIMIT = 4;

const removeTip = ({ threadCount = 0 }: ArtifactMeta): string => {
  if (!threadCount) return "Remove it";
  return threadCount === 1 ? "Remove it and its thread" : `Remove it and its ${threadCount} threads`;
};

// The strip holds the pages opened last in the order this conversation made them, so a pick never moves a tab from under the pointer or the focus.
const tabs = computed((): Tab[] => {
  const made = session.value?.artifacts ?? [];
  const shown = entries.value.slice(0, TAB_LIMIT);
  const open = entries.value.find((meta) => meta.slug === selected.value);
  if (open && !shown.includes(open)) shown.splice(TAB_LIMIT - 1, 1, open);
  return shown
    .sort((a, b) => made.indexOf(a.slug) - made.indexOf(b.slug))
    .map((meta) => ({ id: meta.slug, label: nameOf(meta) }));
});

// The entry open in the sheet was removed, wherever that happened, so the sheet moves to the next one.
watch(picked, (now, before) => {
  if (before && !now && before.slug === selected.value) selected.value = entries.value[0]?.slug;
});

const openUrl = async (): Promise<void> => {
  const url = address.value.trim();
  const key = sc.sessionKey.value;
  if (!url || !key || isOpening.value) return;
  isOpening.value = true;
  refused.value = undefined;
  try {
    if (isLocalPath(url)) await links.open(url);
    else selected.value = (await web.open(url)).slug;
    address.value = "";
  } catch {
    refused.value = "The sidecar could not open that. Try again in a moment.";
  } finally {
    isOpening.value = false;
  }
};
</script>

<template>
  <section class="artifacts" data-region="artifacts">
    <ArtifactSheet :conversation="sc.sessionKey.value" :kind="picked?.kind" :path="picked?.path" :slug="picked?.slug">
      <template #lead>
        <Tabs v-if="tabs.length" v-model="selected" class="tabs" label="Artifacts of this conversation" :tabs="tabs" />
      </template>
      <template #end>
        <Tooltip label="Close the artifact">
          <IconButton icon="x" label="Close the artifact" size="sm" @click="chrome.view.close()" />
        </Tooltip>
      </template>
      <p class="centered">Pick a page or a plan to open it here.</p>
    </ArtifactSheet>

    <aside v-if="artifact.isListed" class="list" aria-label="Artifacts" data-region="artifacts-list">
      <header class="bar">
        <div class="row">
          <span class="title">Artifacts</span>
          <span class="meta">{{ entries.length ? plural(entries.length, "item") : "" }}</span>
          <span class="spacer" />
          <Tooltip label="Hide the list">
            <IconButton icon="x" label="Hide the list" size="sm" @click="artifact.isListed = false" />
          </Tooltip>
        </div>
        <form
          class="open"
          data-region="open-url"
          :data-focused="isFocused"
          :data-refused="!!refused"
          @submit.prevent="openUrl"
        >
          <WebFavicon class="globe" :address="address" />
          <input
            v-model="address"
            aria-label="Open a URL or a file"
            autocomplete="off"
            class="field"
            inputmode="url"
            placeholder="Open a URL or a file"
            spellcheck="false"
            type="text"
            :aria-invalid="!!refused"
            :disabled="isOpening || !sc.sessionKey.value"
            @blur="isFocused = false"
            @focus="isFocused = true"
            @input="refused = undefined"
          />
        </form>
        <p v-if="refused" class="hint" data-tone="error" role="alert">{{ refused }}</p>
      </header>
      <div class="scroll">
        <p v-if="!sc.sessionKey.value" class="empty">No conversation is selected.</p>
        <p v-else-if="!sc.ready.value" class="empty">Reading the artifacts…</p>
        <p v-else-if="!entries.length" class="empty">This conversation hasn't made a page or a plan yet.</p>
        <div
          v-for="meta in entries"
          :key="meta.slug"
          class="item"
          data-region="artifact-row"
          :data-kind="meta.kind"
          :data-slug="meta.slug"
        >
          <button
            class="entry plain-button focusable"
            type="button"
            :data-selected="meta.slug === selected"
            data-cmt="artifact"
            :data-cmt-label="nameOf(meta)"
            :data-cmt-tell="`On ${basename(meta.path)}`"
            @click="selected = meta.slug"
          >
            <span class="head">
              <ArtifactsKindIcon :meta="meta" :page="meta.slug === selected ? web.page : undefined" />
              <span v-if="meta.kind === 'web'" class="age">{{ hostOf(meta) }}</span>
              <span v-else-if="meta.updated" class="age">{{ relativeAge(meta.updated) }}</span>
            </span>
            <span class="name">{{ nameOf(meta) }}</span>
          </button>
          <Tooltip v-if="meta.kind === 'web' || meta.kind === 'file'" class="actions" kbd="⌘⌫" :label="removeTip(meta)">
            <IconButton
              data-region="remove-entry"
              icon="trash"
              :label="`Remove ${nameOf(meta)} from Artifacts`"
              size="sm"
              @click="web.remove(meta)"
            />
          </Tooltip>
          <ErrorLine
            v-if="web.removeFailures[meta.slug]"
            class="remove-failed"
            :text="web.removeFailures[meta.slug] ?? ''"
          />
        </div>
      </div>
    </aside>
  </section>
</template>

<style scoped>
.artifacts {
  @apply relative flex h-full min-h-0 flex-col;
}

.artifacts > :first-child {
  @apply flex-1;
}

.tabs {
  @apply min-w-0;
}

.list {
  @apply absolute top-15 right-3 bottom-3 z-20 flex w-80 max-w-[calc(100%_-_--spacing(6))] flex-col overflow-hidden rounded-lg border border-line bg-surface-raised shadow-float [--ink-fill:var(--surface)];
}

.bar {
  @apply flex flex-none flex-col gap-2.5 border-b border-b-line px-3.5 pt-2.5 pb-3;
}

.row {
  @apply flex items-center gap-2;
}

.spacer {
  @apply flex-1;
}

.open {
  @apply m-0 flex h-8 w-full cursor-text items-center gap-2 rounded-lg bg-surface px-3 py-0;
}

.open[data-focused="true"] {
  @apply outline-2 outline-offset-2 outline-focus-ring;
}

.open[data-refused="true"] {
  @apply inset-ring inset-ring-danger;
}

.globe {
  @apply flex-none text-ink-tertiary;
}

.open[data-refused="true"] .globe {
  @apply text-danger;
}

.field {
  @apply min-w-0 flex-1 border-0 bg-transparent p-0 ink-text-small text-ink outline-none placeholder:text-ink-tertiary;
}

.hint {
  @apply m-0 px-1 ink-text-caption text-pretty text-ink-secondary;
}

.hint[data-tone="error"] {
  @apply text-danger;
}

.title {
  @apply ink-text-small font-medium;
}

.meta {
  @apply ink-text-meta text-ink-tertiary;
}

.scroll {
  @apply flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto p-1.5;
}

.remove-failed {
  @apply px-3 pb-2;
}

.item {
  @apply relative flex-none settle;
  --row-bg: var(--surface-raised);
}

.item:hover,
.item:has(.entry[data-selected="true"]) {
  --row-bg: var(--line);
}

/* Laid over the row's right end like the review tree's actions, so the text runs under it and never rewraps. */
.actions {
  @apply absolute inset-y-px right-px flex items-center rounded-r-md bg-linear-to-r from-transparent to-(--row-bg) to-[18px] pr-1.5 pl-4.5 opacity-0 transition-opacity duration-quick ease-out;
}

.item:hover .actions,
.item:focus-within .actions {
  @apply opacity-100;
}

.entry {
  @apply flex w-full flex-col gap-1.5 rounded-md border-0 bg-transparent px-3 py-2.5 text-left transition-colors duration-quick ease-out;
}

.item:hover .entry,
.entry[data-selected="true"] {
  @apply bg-line;
}

.head {
  @apply flex items-center gap-2;
}

.age {
  @apply min-w-0 truncate ink-text-meta text-ink-tertiary;
}

.name {
  @apply line-clamp-2 ink-text-small font-medium wrap-break-word text-ink;
}

.empty {
  @apply m-0 p-2 ink-text-small text-ink-secondary;
}

.centered {
  @apply m-0 flex flex-1 items-center justify-center p-4 ink-text-small text-ink-secondary;
}
</style>
