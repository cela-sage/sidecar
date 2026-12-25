<script lang="ts" setup>
import { useElementSize } from "@vueuse/core";

const { progress, src } = defineProps<{ progress: number; src: string }>();
const emit = defineEmits<{ seek: [event: MouseEvent] }>();

const BAR_PX = 3;
const GAP_PX = 2;

const { run: readBytes } = useAction(api.file.bytes);
const line = useTemplateRef<HTMLElement>("line");
const { width } = useElementSize(line);
const peaks = ref<readonly number[]>([]);

const bars = computed(() => SoundWave.fit(peaks.value, Math.floor((width.value + GAP_PX) / (BAR_PX + GAP_PX))));
const played = computed(() => Math.round(progress * bars.value.length));

onMounted(async () => {
  peaks.value = await SoundWave.of(() => readBytes(src)).catch(() => SoundWave.FLAT);
});
</script>

<template>
  <span ref="line" class="wave" aria-hidden="true" @click="emit('seek', $event)">
    <span v-for="(height, at) in bars" :key="at" class="bar" :data-played="at < played" :style="{ '--h': height }" />
  </span>
</template>

<style scoped>
.wave {
  @apply flex min-w-0 flex-1 cursor-pointer items-center justify-between overflow-hidden;
}

.bar {
  @apply w-0.75 flex-none rounded-xs bg-line-strong;
  height: calc(var(--h) * 100%);
}

.bar[data-played="true"] {
  @apply bg-invert;
}
</style>
