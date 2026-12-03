<script lang="ts" setup>
import { CornerDownRight } from "@lucide/vue";
import type { PostedRow } from "~/utils/channel-artifacts";

const channel = $channel();
const overlay = $previewOverlay();

const posted = computed(() => channel.artifacts);

const titleOf = ({ meta }: PostedRow): string => meta.title || deslug(meta.slug);

const preview = (row: PostedRow): void => {
  const { path, slug } = row.meta;
  overlay.open({
    byline: `${row.speaker.name} · ${clockOf(row.at)}`,
    kind: "page",
    path,
    src: `/artifact/${encodeURIComponent(slug)}?cells=static`,
    title: titleOf(row),
  });
};
</script>

<template>
  <div class="arts" data-region="channel-artifacts">
    <div v-if="!posted.total" class="empty">
      <span class="empty-title">Nothing was posted yet</span>
      <span class="empty-hint">A page or a plan named in a post lands here.</span>
    </div>
    <div v-else class="scroll">
      <div class="column">
        <section v-for="section in posted.sections" :key="section.title" class="group" :aria-label="section.title">
          <header class="head">
            <span class="head-title">{{ section.title }}</span>
            <span class="head-count">{{ section.rows.length }}</span>
          </header>
          <div
            v-for="row in section.rows"
            :key="row.meta.slug"
            class="row focusable"
            data-region="channel-artifact"
            data-tip="Open the preview"
            role="button"
            tabindex="0"
            :aria-label="titleOf(row)"
            @click="preview(row)"
            @keydown.enter.prevent="preview(row)"
            @keydown.space.prevent="preview(row)"
          >
            <ChannelArtifactThumb :slug="row.meta.slug" />
            <span class="title">{{ titleOf(row) }}</span>
            <button
              class="go plain-button focusable"
              data-tip="Go to the post in Messages"
              type="button"
              @click.stop="channel.jump(row.post)"
              @keydown.stop
            >
              <UiIcon :icon="CornerDownRight" size="xs" />Go to post
            </button>
            <span class="by">
              <ChannelFace :size="18" :speaker="row.speaker" />
              <span class="name">{{ row.speaker.name }}</span>
            </span>
            <time class="at" :datetime="row.at">{{ clockOf(row.at) }}</time>
          </div>
        </section>
      </div>
    </div>
  </div>
</template>

<style scoped>
.arts {
  @apply flex min-h-0 flex-1 flex-col;
}

.scroll {
  @apply min-h-0 flex-1 overflow-y-auto;
}

.column {
  @apply mx-auto flex max-w-225 flex-col gap-4 px-5 py-3.5;
}

.group {
  @apply flex flex-col gap-0.5;
}

.head {
  @apply flex h-7 items-baseline gap-1.75 px-1;
}

.head-title {
  @apply ink-text-body-strong font-medium;
}

.head-count {
  @apply ink-text-meta text-ink-secondary;
}

.row {
  @apply box-border flex h-12 cursor-zoom-in items-center gap-2.5 rounded-lg py-0 pr-2.5 pl-1;
}

@media (hover: hover) and (pointer: fine) {
  .row:hover {
    @apply bg-surface-raised;
  }
}

.title {
  @apply min-w-0 flex-1 truncate ink-text-body-strong;
}

.go {
  @apply inline-flex h-6.5 flex-none items-center gap-1.25 rounded-lg border border-line-strong bg-surface pr-2.25 pl-1.75 ink-text-caption font-medium text-ink opacity-0;
}

.row:hover .go,
.row:focus-within .go {
  @apply opacity-100;
}

@media (hover: none) {
  .go {
    @apply opacity-100;
  }
}

@media (hover: hover) and (pointer: fine) {
  .go:hover {
    @apply bg-surface-raised;
  }
}

.by {
  @apply flex flex-none items-center gap-1.5;
}

.name {
  @apply ink-text-caption text-ink-secondary;
}

.at {
  @apply min-w-10 flex-none text-right ink-text-meta whitespace-nowrap text-ink-tertiary;
}

.empty {
  @apply flex flex-1 flex-col items-center justify-center gap-1.5;
}

.empty-title {
  @apply ink-text-body-strong font-medium;
}

.empty-hint {
  @apply ink-text-caption text-ink-secondary;
}
</style>
