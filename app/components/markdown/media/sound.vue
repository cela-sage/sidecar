<script lang="ts" setup>
import { IconButton, Tooltip } from "@cela/design";
import type { ChatMedia } from "~/components/conversation/media.vue";

const { media } = defineProps<{ media: ChatMedia }>();

const links = useLinks();
const player = useTemplateRef<HTMLMediaElement>("player");
const { clock, isPlaying, isStarted, progress, read, seek, toggle } = usePlayer(player);
</script>

<template>
  <div class="sound" data-region="media-sound">
    <audio
      ref="player"
      preload="metadata"
      :src="media.src"
      @ended="read"
      @loadedmetadata="read"
      @pause="read"
      @play="read"
      @timeupdate="read"
    />
    <Tooltip :label="isPlaying ? 'Pause' : 'Play'">
      <IconButton
        :icon="isPlaying ? 'pause' : 'play'"
        :label="isPlaying ? 'Pause' : 'Play'"
        size="sm"
        @click="toggle"
      />
    </Tooltip>
    <Tooltip class="tip" label="Open in Files">
      <a class="name" :href="media.path" @click.prevent="links.open(media.path)">{{ FileKind.nameOf(media.path) }}</a>
    </Tooltip>
    <span v-if="isStarted" class="track" aria-hidden="true" @click="seek">
      <span class="fill" :style="{ '--p': progress }" />
    </span>
    <span class="time">{{ clock }}</span>
  </div>
</template>

<style scoped>
.sound {
  @apply flex h-9 items-center gap-2 pr-3.5 pl-2;
}

.tip {
  @apply min-w-0 flex-1;
}

.name {
  @apply min-w-0 truncate ink-text-body text-ink no-underline;
}

@media (hover: hover) and (pointer: fine) {
  .name:hover {
    @apply underline underline-offset-3;
  }
}

.track {
  @apply relative h-3 w-24 flex-none cursor-pointer;
}

.track::before,
.fill {
  @apply absolute top-1/2 left-0 h-0.75 -translate-y-1/2 rounded-xs;
}

.track::before {
  content: "";
  @apply w-full bg-line-strong;
}

.fill {
  @apply bg-invert;
  width: calc(var(--p) * 100%);
}

.time {
  @apply flex-none ink-text-meta text-ink-secondary tabular-nums;
}
</style>
