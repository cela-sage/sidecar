<script lang="ts">
import { ErrorLine, Icon, Tooltip, type IconName } from "@cela/design";

export interface ChatMedia {
  path: string;
  kind: "image" | "video" | "audio";
  src: string;
  size?: number;
}
</script>

<script lang="ts" setup>
const { media } = defineProps<{ media: ChatMedia }>();

const BARS = 120;
const ICONS: Record<ChatMedia["kind"], IconName> = { audio: "fileAudio", image: "fileImage", video: "fileVideo" };

const links = useLinks();
const openFailure = ref<string>();

const openPath = async (): Promise<void> => {
  openFailure.value = undefined;
  openFailure.value = await links.open(media.path, { quiet: true });
};
const overlay = $previewOverlay();
const byline = inject(ProseKeys.byline, undefined);
const player = useTemplateRef<HTMLMediaElement>("player");
const duration = ref(0);
const time = ref(0);
const isPlaying = ref(false);
const bars = ref<number[]>([]);

const meta = computed(() =>
  [FileKind.extensionOf(media.path).toUpperCase(), media.size && sizeLabel(media.size)].filter(Boolean).join(" · "),
);
const progress = computed(() => (duration.value ? time.value / duration.value : 0));
const played = computed(() => Math.round(progress.value * bars.value.length));

const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;

const preview = (): void => {
  const isSvg = FileKind.extensionOf(media.path) === "svg";
  overlay.open({
    byline: byline?.value,
    kind: isSvg ? "svg" : "picture",
    path: media.path,
    src: media.src,
    title: media.path.split("/").at(-1) ?? media.path,
  });
};

const toggle = (): void => {
  const element = player.value;
  if (!element) return;
  if (element.paused) void element.play().catch(() => undefined);
  else element.pause();
};

const seek = (event: MouseEvent): void => {
  const element = player.value;
  const track = event.currentTarget;
  if (!element || !duration.value || !(track instanceof HTMLElement)) return;
  const box = track.getBoundingClientRect();
  element.currentTime = Math.min(Math.max((event.clientX - box.left) / box.width, 0), 1) * duration.value;
};

const heard = (): void => {
  const element = player.value;
  if (!element) return;
  time.value = element.currentTime;
  duration.value = Number.isFinite(element.duration) ? element.duration : 0;
  isPlaying.value = !element.paused && !element.ended;
};

// An offline context, since a live one created without a gesture warns in the console.
const waveOf = async (body: ArrayBuffer): Promise<number[]> => {
  const decoded = await new OfflineAudioContext(1, 1, 44_100).decodeAudioData(body);
  const samples = decoded.getChannelData(0);
  const step = Math.max(1, Math.floor(samples.length / BARS));
  const peaks = Array.from({ length: BARS }, (_, at) => {
    let peak = 0;
    for (let index = at * step; index < Math.min((at + 1) * step, samples.length); index++)
      peak = Math.max(peak, Math.abs(samples[index] ?? 0));
    return peak;
  });
  const top = Math.max(...peaks, 0.0001);
  return peaks.map((peak) => Math.max(0.12, peak / top));
};

const bodyOf = async (): Promise<ArrayBuffer | undefined> => {
  const reply = await fetch(media.src);
  return reply.ok ? reply.arrayBuffer() : undefined;
};

onMounted(async () => {
  if (media.kind !== "audio") return;
  const body = await bodyOf().catch(() => undefined);
  bars.value = body
    ? await waveOf(body).catch(() => Array.from({ length: BARS }, () => 0.12))
    : Array.from({ length: BARS }, () => 0.12);
});
</script>

<template>
  <Tooltip v-if="media.kind === 'image'" label="Open the preview">
    <button class="photo plain-button focusable" type="button" @click="preview">
      <img :alt="media.path" class="image" :src="media.src" />
    </button>
  </Tooltip>

  <figure v-else class="media" :data-kind="media.kind">
    <figcaption class="caption">
      <Tooltip class="path-tip" label="Open in Files">
        <a class="path" :href="media.path" @click.prevent="openPath">
          <Icon class="kind" :name="ICONS[media.kind]" :size="12" />
          <span class="name">{{ media.path }}</span>
        </a>
      </Tooltip>
      <span class="meta">{{ meta }}</span>
    </figcaption>
    <ErrorLine v-if="openFailure" class="open-failed" :text="openFailure" />

    <div v-if="media.kind === 'video'" class="screen">
      <video
        ref="player"
        class="video"
        playsinline
        preload="metadata"
        :src="`${media.src}#t=0.1`"
        @click="toggle"
        @ended="heard"
        @loadedmetadata="heard"
        @pause="heard"
        @play="heard"
        @timeupdate="heard"
      />
      <button v-if="!isPlaying" class="big-play plain-button focusable" aria-label="Play" type="button" @click="toggle">
        <Icon name="play" />
      </button>
      <div class="controls">
        <button
          class="small-play plain-button focusable"
          :aria-label="isPlaying ? 'Pause' : 'Play'"
          type="button"
          @click="toggle"
        >
          <Icon :name="isPlaying ? 'pause' : 'play'" :size="12" />
        </button>
        <span class="track" aria-hidden="true" @click="seek"><span class="fill" :style="{ '--p': progress }" /></span>
        <span class="time">{{ clock(time) }} / {{ clock(duration) }}</span>
      </div>
    </div>

    <div v-else class="sound">
      <audio
        ref="player"
        preload="metadata"
        :src="media.src"
        @ended="heard"
        @loadedmetadata="heard"
        @pause="heard"
        @play="heard"
        @timeupdate="heard"
      />
      <button
        class="sound-play plain-button focusable"
        :aria-label="isPlaying ? 'Pause' : 'Play'"
        type="button"
        @click="toggle"
      >
        <Icon :name="isPlaying ? 'pause' : 'play'" :size="12" />
      </button>
      <span class="wave" aria-hidden="true" @click="seek">
        <span
          v-for="(height, at) in bars"
          :key="at"
          class="bar"
          :data-played="at < played"
          :style="{ '--h': height }"
        />
      </span>
      <span class="time">{{ clock(isPlaying || time ? time : duration) }}</span>
    </div>
  </figure>
</template>

<style scoped>
.open-failed {
  @apply px-3 pb-2;
}

.media {
  @apply m-0 flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-surface;
}

.caption {
  @apply flex h-8.5 min-w-0 items-center gap-2 border-b border-b-line px-3;
}

.path-tip {
  @apply min-w-0 flex-1;
}

.path {
  @apply flex w-full min-w-0 items-center gap-1.75 ink-text-meta-strong text-ink no-underline;
}

@media (hover: hover) and (pointer: fine) {
  .path:hover .name {
    @apply underline underline-offset-3;
  }
}

.kind {
  @apply flex-none text-ink-secondary;
}

.name {
  @apply min-w-0 truncate;
}

.meta {
  @apply flex-none ink-text-meta text-ink-secondary;
}

.photo {
  @apply m-0 block max-w-full cursor-zoom-in overflow-hidden rounded-lg border-0 bg-transparent p-0;
}

.image {
  @apply block h-auto max-w-full;
}

.screen {
  @apply relative h-48 overflow-hidden bg-surface-raised;
}

.video {
  @apply block size-full cursor-pointer object-cover;
}

.big-play {
  @apply absolute top-1/2 left-1/2 inline-flex size-11 -translate-1/2 items-center justify-center rounded-full border-0 bg-invert pl-0.5 text-on-invert;
}

.controls {
  @apply absolute right-2 bottom-2 left-2 flex h-7 items-center gap-2.5 rounded-full bg-surface-raised px-2;
}

.small-play {
  @apply inline-flex size-5 flex-none items-center justify-center rounded-full border-0 bg-transparent p-0 text-ink;
}

.track {
  @apply relative h-0.75 flex-1 cursor-pointer overflow-hidden rounded-xs bg-line-strong;
}

.fill {
  @apply absolute inset-y-0 left-0 bg-invert;
  width: calc(var(--p) * 100%);
}

.time {
  @apply flex-none ink-text-meta-strong text-ink;
}

.sound {
  @apply flex h-13 items-center gap-3 pr-3.5 pl-2.5;
}

.sound-play {
  @apply inline-flex size-8 flex-none items-center justify-center rounded-full border-0 bg-invert pl-0.5 text-on-invert;
}

.wave {
  @apply flex h-7 min-w-0 flex-1 cursor-pointer items-center gap-0.5 overflow-hidden;
}

.bar {
  @apply w-0.75 flex-none rounded-xs bg-line-strong;
  height: calc(var(--h) * 100%);
}

.bar[data-played="true"] {
  @apply bg-invert;
}

.sound .time {
  @apply text-ink-secondary;
}
</style>
