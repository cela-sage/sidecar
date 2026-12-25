<script lang="ts" setup>
import { Icon, Tooltip } from "@cela/design";
import type { ChatMedia } from "~/components/conversation/media.vue";

const { pictures } = defineProps<{ pictures: ChatMedia[] }>();

const TILES = 6;

const overlay = $previewOverlay();
const byline = inject(ProseKeys.byline, undefined);

const tiles = computed(() => pictures.slice(0, TILES));
const rest = computed(() => pictures.length - tiles.value.length);

const isLast = (at: number): boolean => at === tiles.value.length - 1;

const open = (at: number): void =>
  overlay.openAmong(
    pictures.map((one) => Glances.of(one, byline?.value)),
    at,
  );
</script>

<template>
  <div class="grid-of" data-region="media-grid" :data-count="tiles.length">
    <Tooltip v-for="(one, at) in tiles" :key="one.path" class="tile" :label="FileKind.nameOf(one.path)">
      <button
        class="open plain-button focusable"
        type="button"
        :aria-label="rest && isLast(at) ? `Open all ${pictures.length}` : `Open ${FileKind.nameOf(one.path)}`"
        @click="open(at)"
      >
        <video v-if="one.kind === 'video'" class="picture" muted preload="metadata" :src="`${one.src}#t=0.1`" />
        <img v-else alt="" class="picture" :src="one.src" />
        <span v-if="rest && isLast(at)" class="rest" data-theme="dark">+{{ rest }}</span>
        <span v-else-if="one.kind === 'video'" class="play"><Icon name="play" /></span>
      </button>
    </Tooltip>
  </div>
</template>

<style scoped>
.grid-of {
  @apply grid w-full grid-cols-6 gap-0.5 overflow-hidden rounded-lg;
}

.tile {
  @apply col-span-2 aspect-video min-w-0;
}

/* Fewer pictures stand larger, and where one is left over the larger row goes on top. */
.grid-of:is([data-count="2"], [data-count="3"], [data-count="4"]) .tile,
.grid-of[data-count="5"] .tile:nth-child(-n + 2) {
  @apply col-span-3;
}

.grid-of[data-count="3"] .tile:first-child {
  @apply col-span-6;
}

.open {
  @apply relative m-0 block size-full cursor-zoom-in border-0 bg-surface-raised p-0 -outline-offset-2;
}

.picture {
  @apply pointer-events-none block size-full object-cover;
}

.rest {
  @apply absolute inset-0 grid place-items-center bg-canvas/60 ink-text-title text-ink;
}

.play {
  @apply absolute top-1/2 left-1/2 -translate-1/2 rounded-full bg-surface p-2 text-ink shadow-float;
}
</style>
