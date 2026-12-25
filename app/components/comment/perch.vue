<script lang="ts" setup>
import { useElementSize } from "@vueuse/core";

const { tethered = false } = defineProps<{ tethered?: boolean }>();

const emit = defineEmits<{ height: [px: number] }>();

const root = useTemplateRef<HTMLElement>("root");
const { height } = useElementSize(root, undefined, { box: "border-box" });
watch(height, (px) => emit("height", px));
</script>

<template>
  <div ref="root" class="perched">
    <span v-if="tethered" class="tether" aria-hidden="true" />
    <slot />
  </div>
</template>

<style scoped>
/* Its foot is the space to the next note, or to the end of the page. */
.perched {
  @apply pb-(--notes-gap);
}

.tether {
  @apply absolute top-(--tether-y) right-full h-0.5 w-(--tether) -translate-y-px rounded-full bg-invert;
}
</style>
