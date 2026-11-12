<script lang="ts" setup>
const {
  icon,
  image,
  letter,
  size = "sm",
} = defineProps<{ icon?: string; image?: string; letter: string; size?: "sm" | "lg" }>();

const source = computed(() => (image ? `/api/projects/face?path=${encodeURIComponent(image)}` : undefined));
</script>

<template>
  <span class="face" aria-hidden="true" :data-size="size">
    <img v-if="source" alt="" class="image" :src="source" />
    <span v-else-if="icon" class="icon">{{ icon }}</span>
    <span v-else class="letter">{{ letter }}</span>
  </span>
</template>

<style scoped>
.face {
  @apply inline-flex size-4 flex-none items-center justify-center overflow-hidden rounded-sm;
}

.face[data-size="lg"] {
  @apply size-16;
}

.image {
  @apply size-full object-contain;
}

.icon {
  @apply typo-caption leading-none;
}

.face[data-size="lg"] .icon {
  @apply text-5xl;
}

.letter {
  @apply flex size-full items-center justify-center rounded-sm bg-sunken typo-mono-nano font-bold text-muted;
}

.face[data-size="lg"] .letter {
  @apply bg-transparent text-5xl font-extrabold;
}
</style>
