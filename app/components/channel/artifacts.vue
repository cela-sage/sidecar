<script lang="ts" setup>
import type { BuiltRow, BuiltSection } from "~/utils/channel-artifacts";

const channel = $channel();
const overlay = $previewOverlay();

const built = computed(() => channel.artifacts);

const titleOf = ({ meta }: BuiltRow): string => meta.title || deslug(meta.slug);

const preview = (row: BuiltRow, { speaker }: BuiltSection): void => {
  const { path, slug, updated } = row.meta;
  overlay.open({
    byline: [speaker.name, relativeAge(updated)].filter(Boolean).join(" · "),
    kind: "page",
    path,
    src: `/artifact/${encodeURIComponent(slug)}?cells=static`,
    title: titleOf(row),
  });
};
</script>

<template>
  <div class="arts" data-region="channel-artifacts">
    <div v-if="!built.total" class="empty">
      <span class="empty-title">Nothing here yet</span>
      <span class="empty-hint">What this channel's members build lands here, posted or not.</span>
    </div>
    <div v-else class="scroll">
      <div class="column">
        <p class="lede">
          What this channel's members built, <strong>posted or not</strong> · {{ built.total }} built,
          {{ built.posted }} posted
        </p>
        <section
          v-for="section in built.sections"
          :key="section.speaker.key"
          class="member"
          :aria-label="section.speaker.name"
          :data-presence="section.speaker.presence"
        >
          <header class="who">
            <ChannelFace :size="20" :speaker="section.speaker" />
            <span class="name">{{ section.speaker.name }}</span>
            <span v-if="section.speaker.role" class="role">{{ section.speaker.role }}</span>
            <span class="work">{{ section.speaker.work }}</span>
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
            :data-posted="!!row.post"
            @click="preview(row, section)"
            @keydown.enter.prevent="preview(row, section)"
            @keydown.space.prevent="preview(row, section)"
          >
            <ChannelArtifactThumb :slug="row.meta.slug" />
            <span class="kind" :data-kind="row.kind">{{ row.kind }}</span>
            <span class="title">{{ titleOf(row) }}</span>
            <button
              v-if="row.post"
              class="posted plain-button focusable"
              data-tip="Go to the post in Messages"
              type="button"
              @click.stop="channel.jump(row.post)"
              @keydown.stop
            >
              Posted
            </button>
            <span v-else class="state">Not posted</span>
            <time class="at">{{ relativeAge(row.meta.updated) }}</time>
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
  @apply mx-auto flex max-w-225 flex-col gap-3 px-5 py-3.5;
}

.lede {
  @apply m-0 typo-caption text-muted;
}

.lede strong {
  @apply font-semibold text-fg;
}

.member {
  @apply flex flex-col gap-0.5;
}

.who {
  @apply flex h-7 items-center gap-2 px-1;
}

.name {
  @apply typo-body-strong font-bold;
}

.member[data-presence="offline"] .name,
.member[data-presence="offline"] .title {
  @apply text-muted;
}

.role {
  @apply flex-none rounded-sm bg-sunken px-1.25 py-px typo-mono-pico font-semibold tracking-wide text-muted;
}

.work {
  @apply min-w-0 truncate typo-mono-micro text-subtle;
}

.row {
  @apply box-border flex h-12 cursor-zoom-in items-center gap-2.5 rounded-field py-0 pr-2.5 pl-1;
}

@media (hover: hover) and (pointer: fine) {
  .row:hover {
    @apply bg-sunken;
  }
}

.kind {
  @apply flex-none rounded-full bg-sunken px-1.75 py-0.5 typo-mono-pico font-medium tracking-widest text-muted;
}

.kind[data-kind="Plan"] {
  @apply bg-primary-soft text-primary-deep;
}

.title {
  @apply min-w-0 flex-1 truncate typo-body-strong;
}

.state {
  @apply flex-none typo-caption text-muted;
}

.posted {
  @apply h-5.5 flex-none rounded-md border-0 bg-transparent px-1.5 typo-caption text-muted underline decoration-border-strong underline-offset-3;
}

@media (hover: hover) and (pointer: fine) {
  .posted:hover {
    @apply text-fg;
  }
}

.at {
  @apply w-10 flex-none text-right typo-mono-micro text-subtle;
}

.empty {
  @apply flex flex-1 flex-col items-center justify-center gap-1.5;
}

.empty-title {
  @apply typo-body-strong font-bold;
}

.empty-hint {
  @apply typo-caption text-muted;
}
</style>
